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
    /// The address as the client lists it, which the request and the API's operation name as it is.
    redirect_uri: String,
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
        let (address, path) = listens_on(&redirect_uri)?;
        Some(Way {
            endpoint: endpoint.clone(),
            scope: scope.clone(),
            client_id,
            redirect_uri,
            address,
            path,
        })
    })
    .collect()
}

/// The address and the path on which the shell takes an answer to `uri`, where it is one of `http` on a
/// loopback address of IP that names its port, and holds no name, no password and no fragment. RFC 8252
/// has an app name the address, and not `localhost`, which another program's address may be.
fn listens_on(uri: &str) -> Option<(SocketAddr, String)> {
    let uri = Url::parse(uri).ok()?;
    let ip = match uri.host()? {
        Host::Ipv4(ip) => IpAddr::V4(ip),
        Host::Ipv6(ip) => IpAddr::V6(ip),
        Host::Domain(_) => return None,
    };
    let port = uri.port().filter(|port| *port != 0)?;
    let is_plain = uri.scheme() == "http"
        && uri.username().is_empty()
        && uri.password().is_none()
        && uri.fragment().is_none();
    (is_plain && ip.is_loopback()).then(|| (SocketAddr::new(ip, port), uri.path().to_owned()))
}

impl Way {
    /// The address on which the answer comes back.
    pub const fn address(&self) -> SocketAddr {
        self.address
    }

    /// The path of the answer.
    pub fn path(&self) -> &str {
        &self.path
    }

    /// The address as the provider's client lists it.
    pub fn redirect_uri(&self) -> &str {
        &self.redirect_uri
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
            .append_pair("redirect_uri", &self.redirect_uri)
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
