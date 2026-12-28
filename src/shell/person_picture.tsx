// The picture of a person: of one whom a row of a list names, such as a member, beside their name, and,
// large, the person's own on the page Profile.

import { Avatar, initialsOf } from '../components';
import { usePicture } from './pictures';

/** Whose picture it is: their name, and the path of their picture, where they have one. */
interface PersonPictureProps {
  readonly name: string;
  readonly avatar_url: string | undefined;
  /** How large it is: as a row of a list has it where this is not given. */
  readonly size?: 'sm' | 'lg';
}

/**
 * The person's picture once the window holds it (SHELL-088), and their initials until then and
 * where they have none, which a screen reader hears nothing of, since their name stands on the same page.
 */
export function PersonPicture({ name, avatar_url, size = 'sm' }: PersonPictureProps) {
  const shown = usePicture(avatar_url);
  return (
    <Avatar size={size} variant="soft" aria-hidden={true}>
      {shown === undefined ? null : <Avatar.Image src={shown} alt="" />}
      <Avatar.Fallback>{initialsOf(name)}</Avatar.Fallback>
    </Avatar>
  );
}
