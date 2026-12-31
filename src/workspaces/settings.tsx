// The page Settings of the open workspace: its name, its picture, and how it ends for the person, by what
// their role lets them do (`App-09-Settings.dc.html`, `App-10-Settings-states.dc.html`, WORKSPACES-025 to
// WORKSPACES-040).

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Skeleton } from '../components';
import type { Page } from '../navigation';
import {
  FailureNote,
  ifMatch,
  type LostFocus,
  NameSection,
  PictureSection,
  PicturesWithin,
  Section,
  type SendFailure,
  send,
  useDrawn,
  useLosesFocus,
  useLostFocus,
} from '../shell';
import { useCapabilities } from '../startup';
import { focusControl } from './control';
import { Delete } from './delete';
import { type OpenWorkspace, withAnswer, withoutPicture } from './held';
import { sameWorkspace } from './kept';
import { type EndingProps, Leave } from './leave';
import { useMaySend, useOpenWorkspace } from './open';
import { refusedName } from './refused_name';
import { Tile } from './tile';
import { Ownership } from './transfer';
import { say } from './words';

/** The operations of the page's sections. */
const RENAME = 'PATCH /v1/workspaces/{workspace_id}';
const SET_PICTURE = 'PUT /v1/workspaces/{workspace_id}/picture';
const REMOVE_PICTURE = 'DELETE /v1/workspaces/{workspace_id}/picture';

/** Finds the page's controls, of which the first takes the focus of one that has gone. */
const CONTROLS = 'input, button';

/**
 * Whether an answer of `workspace` by its ID gave the version that a change of it names, which this has read
 * where none did, and the failure of that read, with what reads it again (WORKSPACES-026).
 */
function useVersion(workspace: OpenWorkspace): readonly [boolean, SendFailure | null, () => void] {
  const read = useOpenWorkspace();
  const { readOne } = read;
  const isHeld = read.state === 'read' && read.versions.size > 0;
  const [failure, setFailure] = useState<SendFailure | null>(null);
  const reads = useCallback(() => {
    setFailure(null);
    void readOne(workspace.id).then((ended) => setFailure(ended.kind === 'failed' ? ended.failure : null));
  }, [readOne, workspace.id]);
  // Read again, too, where the same workspace opens anew, with no version, after it went.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `workspace` is what an opening gives anew
  useEffect(() => {
    if (!isHeld) {
      reads();
    }
  }, [isHeld, reads, workspace]);
  return [isHeld, isHeld ? null : failure, reads];
}

/** Still bars in the shape of the page's sections while it is read, of which a screen reader hears nothing (UI-08). */
function Bars() {
  return (
    <div aria-busy="true" className="-mt-1 flex flex-col">
      {['w-[320px]', 'w-[240px]', 'w-[160px]'].map((width) => (
        <div key={width} aria-hidden="true" className="flex flex-col gap-3 border-line border-t py-5">
          <Skeleton animationType="none" className="h-3 w-[140px] rounded-pill" />
          <Skeleton animationType="none" className="h-2.5 w-[280px] max-w-full rounded-pill" />
          <Skeleton animationType="none" className={`h-9 max-w-full rounded-control ${width}`} />
        </div>
      ))}
    </div>
  );
}

/** What a section that a role may lose stands in: as it goes, `focus` takes the focus that a control of it held. */
function OfRole({ focus, children }: { readonly focus: LostFocus; readonly children: ReactNode }) {
  return <div ref={useLosesFocus<HTMLDivElement>(focus)}>{children}</div>;
}

/** The section Name, in which the person renames `workspace` (WORKSPACES-029 to WORKSPACES-032). */
function Name({ workspace: { id, name } }: { readonly workspace: OpenWorkspace }) {
  const { now, readOne, change, changes } = useOpenWorkspace();
  const field = useRef<HTMLInputElement>(null);
  const held = () => {
    const state = now();
    return state.state === 'read' ? state : null;
  };
  return (
    <NameSection
      words={{
        title: say.name,
        label: say.workspaceName,
        changed: say.renamed,
        whoSeesIt: say.everyoneSeesName,
        changedElsewhere: say.renamedMeanwhile,
        couldntSave: say.couldntRename,
      }}
      purpose={null}
      field={field}
      name={name}
      now={() => held()?.open?.name ?? null}
      etagOf={(name) => held()?.versions.get(name)}
      rename={async (name, version) => {
        const { body, etag } = await send({
          operation: RENAME,
          path: { workspace_id: id },
          body: { name },
          ...version,
        });
        change(id, (held) => withAnswer(held, body, etag));
      }}
      readAgain={async () => {
        await readOne(id);
      }}
      refusedName={refusedName}
      changes={changes}
      change={`${id} name`}
    />
  );
}

/** The section Picture, in which the person changes the picture of `workspace` (WORKSPACES-033 to WORKSPACES-036). */
function Picture({ workspace: { id, name, picture_url } }: { readonly workspace: OpenWorkspace }) {
  const { now, readOne, change, changes } = useOpenWorkspace();
  const version = () => {
    const held = now();
    // Another workspace may be open by the time that the person has chosen a file, or none is: the area holds no
    // version of this one then (ARCH-13).
    const isOpen = held.state === 'read' && held.open !== null && sameWorkspace(held.open.id, id);
    return ifMatch(isOpen ? held.versions.get(held.open.name) : undefined);
  };
  const path = { workspace_id: id };
  return (
    <PictureSection
      words={{
        title: say.picture,
        line: say.shownInSwitcher,
        upload: say.uploadPicture,
        changed: say.pictureChanged,
        whoSeesIt: say.everyoneSeesPicture,
        removed: say.pictureRemoved,
        whatStandsIn: say.letterStandsIn,
        couldntUpload: say.couldntUploadPicture,
        couldntRemove: say.couldntRemovePicture,
      }}
      hasPicture={picture_url !== undefined}
      place={`workspace_picture ${id}`}
      notImage="workspaces.picture_not_image"
      malware="workspaces.picture_malware_detected"
      request={() => ({ operation: SET_PICTURE, path, ...version() }) as const}
      uploaded={({ body, etag }) => change(id, (held) => withAnswer(held, body, etag))}
      remove={async () => {
        await send({ operation: REMOVE_PICTURE, path, ...version() });
        change(id, withoutPicture);
      }}
      readAgain={() => void readOne(id)}
      changes={changes}
      choice={`${id} choice`}
      removal={`${id} removal`}
    >
      <Tile name={name} picture_url={picture_url} className="size-10 rounded-card" />
    </PictureSection>
  );
}

/** What the page's sections take. */
interface SectionsProps extends EndingProps {
  /** What holds the focus of a control that goes with its section, or with all of them, as where the workspace opens anew. */
  readonly focus: LostFocus;
}

/** The page's sections, once the version of `workspace` is held: those that the person's role gives them. */
function Sections({ workspace, giveFocus, focus }: SectionsProps) {
  const maySend = useMaySend();
  const { features } = useCapabilities();
  const ending = { workspace, giveFocus };
  return (
    <>
      {maySend(RENAME) ? (
        <OfRole key="rename" focus={focus}>
          <Name workspace={workspace} />
        </OfRole>
      ) : (
        <Section title={say.name}>
          <p className="type-body m-0 text-ink [overflow-wrap:anywhere]">{workspace.name}</p>
        </Section>
      )}
      {features.files && maySend(SET_PICTURE) ? (
        <OfRole key="picture" focus={focus}>
          <Picture workspace={workspace} />
        </OfRole>
      ) : null}
      {maySend('POST /v1/workspaces/{workspace_id}/leave') ? (
        <OfRole key="leave" focus={focus}>
          <Leave {...ending} />
        </OfRole>
      ) : null}
      {maySend('POST /v1/workspaces/{workspace_id}/transfer') ? (
        <OfRole key="ownership" focus={focus}>
          <Ownership {...ending} />
        </OfRole>
      ) : null}
      {maySend('DELETE /v1/workspaces/{workspace_id}') ? (
        <OfRole key="delete" focus={focus}>
          <Delete {...ending} />
        </OfRole>
      ) : null}
    </>
  );
}

/** The page: its title, over the sections, or over still bars, or the note, while the workspace's version isn't held. */
function Settings({ workspace }: { readonly workspace: OpenWorkspace }) {
  const [isHeld, failure, readAgain] = useVersion(workspace);
  const [fades] = useState(!isHeld);
  const page = useRef<HTMLDivElement>(null);
  const drawn = useDrawn();
  // Given once a control shows, also after the bars.
  const focus = useLostFocus(() => page.current?.querySelector<HTMLElement>(CONTROLS)?.focus());
  const giveFocus = (): void => {
    if (drawn.current) {
      focus.lose(null);
    } else {
      // The page has gone with the workspace.
      focusControl();
    }
  };
  let content = <Bars />;
  if (isHeld) {
    content = (
      <div ref={page} className={`-mt-1 flex flex-col ${fades ? 'motion-fade-in' : ''}`}>
        <Sections workspace={workspace} giveFocus={giveFocus} focus={focus} />
      </div>
    );
  } else if (failure !== null) {
    content = (
      <div className="flex justify-center py-4">
        <FailureNote title={say.couldntLoadPage} failure={failure} onTryAgain={readAgain} focus={focus} />
      </div>
    );
  }
  return (
    <>
      <header className="flex min-h-9 items-center">
        <h1 className="type-title m-0">{say.settings}</h1>
      </header>
      {content}
    </>
  );
}

/**
 * The page Settings of the open workspace, for the window's frame's section `Workspace`, whatever the
 * person's role there, or `null` where no workspace is open (WORKSPACES-025). The page of another workspace is
 * another page: what the person typed, and the pictures of the members whom it showed, go as another opens
 * (ARCH-13).
 */
export function useSettingsPage(): Page | null {
  const read = useOpenWorkspace();
  if (read.state !== 'read' || read.open === null) {
    return null;
  }
  return {
    key: 'workspace_settings',
    icon: 'Settings',
    words: say.settings,
    page: (
      <PicturesWithin key={read.open.id}>
        <Settings workspace={read.open} />
      </PicturesWithin>
    ),
  };
}
