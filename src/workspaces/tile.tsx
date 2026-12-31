// The tile of a workspace, the components' tile, which stands for it beside its name.

import { firstLetterOf } from '../components';
import { usePicture } from '../shell';

/** What the tile takes. */
interface TileProps {
  readonly name: string;
  /** The path of the workspace's picture, the workspace's field of that name in the contract. */
  readonly picture_url: string | undefined;
  /** The classes of its size and of its corners, where the size asks for others than the component's. */
  readonly className: string;
}

/**
 * The picture of the workspace once the window holds it (SHELL-088), and its name's first letter, in capitals,
 * until then and where it has none, of which a screen reader hears nothing.
 */
export function Tile({ name, picture_url, className }: TileProps) {
  const shown = usePicture(picture_url);
  return (
    <span aria-hidden={true} className={`sidebar__tile ${className}`}>
      {shown === undefined ? firstLetterOf(name) : <img src={shown} alt="" />}
    </span>
  );
}
