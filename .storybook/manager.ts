import { addons } from 'storybook/manager-api';
import { themes } from 'storybook/theming';

addons.setConfig({
    // The normal theme is light or dark, as the system is.
    theme: { ...themes.normal, brandTitle: 'shadcn Web Components', brandUrl: './' },
});
