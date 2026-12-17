// The region of the toasts as a screen draws it where it draws each toast itself, through
// `Toast.Provider`'s children, with the parts of a toast that the components give.

import { Toast } from '../../src/components';

/**
 * The region of the toasts, which draws each toast as a screen does through `Toast.Provider`'s
 * children: its title and its line in `Toast.Content`, and `Toast.CloseButton`.
 */
export function screenDrawnToasts() {
  return (
    <Toast.Provider>
      {({ toast }) => (
        <Toast toast={toast}>
          <Toast.Content>
            <Toast.Title>{toast.content.title}</Toast.Title>
            <Toast.Description>{toast.content.description}</Toast.Description>
          </Toast.Content>
          <Toast.CloseButton />
        </Toast>
      )}
    </Toast.Provider>
  );
}
