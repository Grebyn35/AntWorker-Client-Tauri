// The picture of a person whom a row of a list names, such as a member, beside their name.

import { Avatar, initialsOf } from '../components';
import { usePicture } from './pictures';

/** Whose picture it is: their name, and the path of their picture, where they have one. */
interface PersonPictureProps {
  readonly name: string;
  readonly avatar_url: string | undefined;
}

/**
 * The person's picture once the window holds it (SHELL-088), and their initials until then and
 * where they have none, which a screen reader hears nothing of, since their name stands beside it.
 */
export function PersonPicture({ name, avatar_url }: PersonPictureProps) {
  const shown = usePicture(avatar_url);
  return (
    <Avatar size="sm" variant="soft" aria-hidden={true}>
      {shown === undefined ? null : <Avatar.Image src={shown} alt="" />}
      <Avatar.Fallback>{initialsOf(name)}</Avatar.Fallback>
    </Avatar>
  );
}
