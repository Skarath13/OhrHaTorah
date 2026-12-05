# Astro Starter Kit: Minimal

```sh
npm create astro@latest -- --template minimal
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:3002`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).

## Motion credits

The interface motion (button press, arrow hand-off, dialog and sheet transitions, toast stack, PIN entry, skeleton loaders, page cross-fade) is written in this repository as plain CSS and vanilla JavaScript, with no animation dependency. The patterns were studied from these MIT-licensed projects:

- [Magic UI](https://github.com/magicuidesign/magicui) and [Motion Primitives](https://github.com/ibelick/motion-primitives): spring press, travelling highlight, text and icon hand-offs
- [shadcn/ui](https://github.com/shadcn-ui/ui): dialog, accordion and skeleton behaviour
- [Vaul](https://github.com/emilkowalski/vaul): bottom sheet and swipe-to-close drawer
- [Sonner](https://github.com/emilkowalski/sonner): stacked toasts
- [input-otp](https://github.com/guilhermerodz/input-otp): PIN entry feedback
- [AutoAnimate](https://github.com/formkit/auto-animate): list enter and leave
- [pqoqubbw/icons](https://github.com/pqoqubbw/icons): drawn check mark
- [swup](https://github.com/swup/swup): page cross-fade, done here with native view transitions
