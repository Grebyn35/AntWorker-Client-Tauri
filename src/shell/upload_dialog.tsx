// The dialog that uploads a file, `Dlg-08-Upload.dc.html`: the file, which the person chooses in the
// system's file picker, and who can download it (SHELL-121, SHELL-122).

import { useState } from 'react';
import { Button, Description, formatSize, Icons, Label, Modal, Radio, RadioGroup } from '../components';
import type { Visibility } from '../contract';
import { type ChosenFile, chooseFile } from './bridge';
import { say } from './words';

/** What the dialog takes. */
interface UploadDialogProps {
  readonly isOpen: boolean;
  /** Its title, which names where the file goes, such as `Upload a file to Acme`. */
  readonly title: string;
  /** Who can download a private file there, such as `Only members of Acme can download it.` */
  readonly privateLine: string;
  /** Closes the dialog. */
  readonly onClose: () => void;
  /** Uploads the file that the person chose, for whom they chose. */
  readonly onUpload: (chosen: ChosenFile, visibility: Visibility) => void;
}

/** The dialog, which closes as its `Upload` is pressed: the file then waits as a row of its list. */
export function UploadDialog({ isOpen, onClose, ...form }: UploadDialogProps) {
  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      isDismissable={false}
    >
      <Modal.Container>
        <Modal.Dialog>
          <Form {...form} isOpen={isOpen} onClose={onClose} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** What the dialog holds: the file, the choice of who can download it, and the two buttons. */
function Form({ isOpen, title, privateLine, onClose, onUpload }: UploadDialogProps) {
  const [chosen, setChosen] = useState<ChosenFile | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('private');
  return (
    <>
      <Modal.Header>
        <Modal.Icon>
          <Icons.Upload />
        </Modal.Icon>
        <Modal.Heading className="[overflow-wrap:anywhere]">{title}</Modal.Heading>
      </Modal.Header>
      <Modal.Body className="flex flex-col gap-4">
        <TheFile chosen={chosen} onChosen={setChosen} />
        <RadioGroup
          name="visibility"
          value={visibility}
          onChange={(value) => setVisibility(value === 'public' ? 'public' : 'private')}
        >
          <Label>{say.whoCanDownload}</Label>
          <Choice value="private" words={say.private} line={privateLine} />
          <Choice value="public" words={say.public} line={say.anyoneWithTheLink} />
        </RadioGroup>
        <p className="type-meta m-0 text-ink-2">{say.cantBeChanged}</p>
      </Modal.Body>
      <Modal.Footer>
        <Button slot="close" variant="secondary">
          {say.cancel}
        </Button>
        <Button
          variant="primary"
          isDisabled={chosen === null}
          onPress={() => {
            // The dialog still takes a press as it fades out, such as the second of a double-click.
            if (isOpen && chosen !== null) {
              onUpload(chosen, visibility);
              onClose();
            }
          }}
        >
          {say.upload}
        </Button>
      </Modal.Footer>
    </>
  );
}

/** One of the two choices of who can download the file: its words, over the line that says who. */
function Choice({
  value,
  words,
  line,
}: {
  readonly value: Visibility;
  readonly words: string;
  readonly line: string;
}) {
  return (
    <Radio value={value}>
      <Radio.Content>
        <Radio.Control>
          <Radio.Indicator />
        </Radio.Control>
        {words}
      </Radio.Content>
      <Description>{line}</Description>
    </Radio>
  );
}

/**
 * The file `chosen`, by its name and its size, or none yet, with the button that opens the system's
 * file picker, which works while the picker is open, and the line that says that the file which the
 * person chose can't be read.
 */
function TheFile({
  chosen,
  onChosen,
}: {
  readonly chosen: ChosenFile | null;
  readonly onChosen: (chosen: ChosenFile) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const choose = async (): Promise<void> => {
    setChoosing(true);
    setUnreadable(false);
    try {
      const file = await chooseFile(say.files);
      if (file !== null) {
        onChosen(file);
      }
    } catch {
      // The shell's log has the line that says why.
      setUnreadable(true);
    } finally {
      setChoosing(false);
    }
  };
  // One button, in the place of the other once a file is chosen, takes the focus that the other held.
  const button = { autoFocus: true, isPending: choosing, onPress: () => void choose() };
  return (
    <div className="flex flex-col items-start gap-2">
      {chosen === null ? (
        <Button key="first" variant="secondary" {...button}>
          <Icons.Upload />
          {say.chooseFile}
        </Button>
      ) : (
        <div className="flex w-full items-center gap-2.5 rounded-card bg-inset py-2 pr-2.5 pl-3 shadow-hairline">
          <span aria-hidden={true} className="flex shrink-0 text-ink-2">
            <Icons.Page />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="type-ui text-ink [overflow-wrap:anywhere]">{chosen.name}</span>
            <span className="type-meta text-ink-2">{formatSize(chosen.size)}</span>
          </span>
          <Button key="another" variant="quiet" size="sm" {...button}>
            {say.chooseAnother}
          </Button>
        </div>
      )}
      {unreadable ? (
        <p role="alert" className="type-meta m-0 text-red">
          {say.thatCantBeRead}
        </p>
      ) : null}
    </div>
  );
}
