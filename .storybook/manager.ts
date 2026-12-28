import { addons } from 'storybook/manager-api';
import { themes } from 'storybook/theming';

/** The theme designer is a whole page with its own tools, so its story has no addon panel under it. */
const designer = 'theme-designer--designer';

addons.setConfig({
    // The normal theme is light or dark, as the system is.
    theme: { ...themes.normal, brandTitle: 'shadcn Web Components', brandUrl: './' },
    layoutCustomisations: {
        showPanel: (state, defaultValue) => (state.storyId === designer ? false : defaultValue),
    },
});
