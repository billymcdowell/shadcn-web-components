import { addons } from 'storybook/manager-api';

/** The theme designer is a whole page with its own tools, so its story has no addon panel under it. */
const designer = 'theme-designer--designer';

addons.setConfig({
  layoutCustomisations: {
    showPanel: (state, defaultValue) => (state.storyId === designer ? false : defaultValue),
  },
});
