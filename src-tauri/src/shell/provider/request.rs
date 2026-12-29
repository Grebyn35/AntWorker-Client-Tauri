//! The request that the browser takes to a provider's authorization endpoint (SHELL-142), as RFC 6749
//! and RFC 7636 write one, and the address on which its answer comes back, as RFC 8252 has an installed
//! app take it.

use std::net::{IpAddr, SocketAddr};

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use ring::digest::{SHA256, digest};
use tauri::Url;
use url::Host;

use crate::contract::schemas::SignInProvider;
use crate::shell::device::Device;
use crate::shell::failure::FailureKind;
use crate::shell::pages::openable;

/// How many random bytes the `state` and the code verifier each hold: 256 bits, whose 43 characters
/// are the fewest that RFC 7636 takes of a verifier.
const RANDOM: usize = 32;

/// A way to ask a provider: its endpoint, one of its clients, and one of the addresses that the client
/// lists, on which the shell can take the answer.
pub struct Way {
    endpoint: Url,
    scope: String,
    client_id: String,
    takes: Takes,
}

/// An address that a client lists, on which the shell can take an answer.
struct Takes {
    /// The address as the request and the API's operation name it: as the client lists it, with the
    /// port on which the shell listens where the client lists it with none ([`Way::on`]).
    redirect_uri: String,
    /// The text of the address before its port and after it, where the client lists it with none.
    around_the_port: Option<(String, String)>,
    /// The address on which the shell listens, whose port is 0 where the client lists it with none.
    address: SocketAddr,
    path: String,
}

/// What a request asked, which its answer is held against, and which the API's operation takes.
pub struct Asked {
    /// The address that the browser opens.
    pub page: Url,
    pub state: String,
    pub code_verifier: String,
}

/// Each way to ask `provider`, in the order in which its clients list their addresses, or none, where
/// there is no provider, or SEC-07 lets the shell open no page at its endpoint.
pub fn ways(provider: Option<SignInProvider>) -> Vec<Way> {
    let Some(provider) = provider else {
        return Vec::new();
    };
    let Some(endpoint) = openable(&provider.authorization_endpoint, cfg!(debug_assertions)) else {
        return Vec::new();
    };
    let scope = provider.scopes.join(" ");
    let uris = provider.clients.into_iter().flat_map(|client| {
        let id = client.client_id;
        client
            .redirect_uris
            .into_iter()
            .map(move |uri| (id.clone(), uri))
    });
    uris.filter_map(|(client_id, redirect_uri)| {
        Some(Way {
            endpoint: endpoint.clone(),
            scope: scope.clone(),
            client_id,
            takes: takes(redirect_uri)?,
        })
    })
    .collect()
}

/// The address `listed`, where the shell can take an answer on it: one of `http` on a loopback address of
/// IP, whose port isn't 0, and which holds no name, no password and no fragment, each part written where
/// RFC 3986 has it. RFC 8252 has an app name the address, and not `localhost`, which another program's
/// address may be. Where `listed` names no port, the system gives any that is free: RFC 8252 has a
/// provider take each port of such an address.
fn takes(listed: String) -> Option<Takes> {
    let uri = Url::parse(&listed).ok()?;
    let ip = match uri.host()? {
        Host::Ipv4(ip) => IpAddr::V4(ip),
        Host::Ipv6(ip) => IpAddr::V6(ip),
        Host::Domain(_) => return None,
    };
    if uri.scheme() != "http" || !ip.is_loopback() || uri.fragment().is_some() {
        return None;
    }
    // `Url` takes an address whose text a request can't name with another port, such as one with no `//`.
    let (scheme, after) = listed.split_once("://")?;
    let after = after.strip_prefix(uri.host_str()?)?;
    let (port, rest) = match after.strip_prefix(':') {
        Some(named) => named.split_at(named.find(['/', '?']).unwrap_or(named.len())),
        None => ("", after),
    };
    if !(rest.is_empty() || rest.starts_with(['/', '?'])) {
        return None;
    }
    let (port, around_the_port) = if port.is_empty() {
        let host = format!("{scheme}://{}", uri.host_str()?);
        (0, Some((host, rest.to_owned())))
    } else {
        (port.parse().ok().filter(|port| *port != 0)?, None)
    };
    Some(Takes {
        path: uri.path().to_owned(),
        redirect_uri: listed,
        around_the_port,
        address: SocketAddr::new(ip, port),
    })
}

impl Way {
    /// The address on which the answer comes back, with the port 0 for any that is free.
    pub const fn address(&self) -> SocketAddr {
        self.takes.address
    }

    /// This way, for whose answer the shell listens on `port`, which its address names from here on
    /// where the client lists it with none.
    pub fn on(mut self, port: u16) -> Self {
        if let Some((host, rest)) = &self.takes.around_the_port {
            self.takes.redirect_uri = format!("{host}:{port}{rest}");
        }
        self
    }

    /// The path of the answer.
    pub fn path(&self) -> &str {
        &self.takes.path
    }

    /// The address as the request and the API's operation name it.
    pub fn redirect_uri(&self) -> &str {
        &self.takes.redirect_uri
    }

    /// A request of this way, with a `state` and a code verifier of its own from `device`'s generator
    /// of random numbers (SEC-13): the endpoint, with what its own query holds, and the parameters of
    /// RFC 6749's authorization request, the verifier's challenge of the method `S256` among them
    /// (SEC-08), each written by the writer of `application/x-www-form-urlencoded` (SEC-17).
    ///
    /// # Errors
    ///
    /// Fails, with the kind of the failure, where the generator gives none.
    pub fn ask(&self, device: &dyn Device) -> Result<Asked, FailureKind> {
        let state = random(device)?;
        let code_verifier = random(device)?;
        let challenge = URL_SAFE_NO_PAD.encode(digest(&SHA256, code_verifier.as_bytes()));
        let mut page = self.endpoint.clone();
        page.query_pairs_mut()
            .append_pair("response_type", "code")
            .append_pair("client_id", &self.client_id)
            .append_pair("redirect_uri", self.redirect_uri())
            .append_pair("scope", &self.scope)
            .append_pair("state", &state)
            .append_pair("code_challenge", &challenge)
            .append_pair("code_challenge_method", "S256");
        Ok(Asked {
            page,
            state,
            code_verifier,
        })
    }
}

/// [`RANDOM`] bytes of `device`'s generator of random numbers, in the letters of base64 that a URL takes.
fn random(device: &dyn Device) -> Result<String, FailureKind> {
    let mut bytes = [0; RANDOM];
    device.random_bytes(&mut bytes)?;
    Ok(URL_SAFE_NO_PAD.encode(bytes))
}
