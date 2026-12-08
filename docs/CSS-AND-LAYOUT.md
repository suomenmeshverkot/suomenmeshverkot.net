# CSS and page layout guidelines

These conventions keep route layout, shared site styling, and page-specific styling predictable in Vue components.

## Global styles

`src/main.ts` imports `src/assets/main.css` once for the whole application. Use `main.css` for styles that are intentionally shared across routes, such as design tokens, document defaults, and reusable page shells. A separate CSS file may be imported from `main.css` when a shared style section grows, but it remains global CSS.

Css class names are ordinary project-defined CSS hooks. Choose names that describe the role of the element, and keep global selectors narrow enough to avoid surprising other routes.

## Page structure

Each route should render one page-level wrapper, with the shared site header and footer outside the route's `<main>` landmark:

```vue
<div class="content-page">
  <SitePageHeader />
  <main class="content-page__main">
    <!-- Route content -->
  </main>
  <SitePageFooter />
</div>
```

Use one `<main>` per route for its primary content. `SitePageHeader` and `SitePageFooter` are shared site components; keep them as siblings of `<main>`, not children of it. A neutral `<div>` wrapper is appropriate because it groups the page layout without adding another semantic landmark.

## Choosing a page shell

- Use `.content-page` for static, text-focused pages such as About, Etiquette, and Terminology. It supplies their shared background, width, minimum height, and page spacing; it is not the `<main>` element and it is not a class to add to every route automatically.
- Interactive pages may use a distinct shell when they need a genuinely different layout or visual treatment. Prefer a shared neutral shell if multiple routes share the same structure and styling. Do not keep parallel classes such as `.content-page` and `.sub-page` when they represent the same layout.
- Keep page-specific structure and styling in the route component. Extract a reusable component or shared shell when the same pattern is used by multiple routes.

## Where styles belong

- Put design tokens, document defaults, shared page-shell rules, and truly site-wide reusable styles in `src/assets/main.css` (or a global stylesheet imported by it).
- Put styles used only by one view in that view's `<style scoped>` block.
- Put a component's own styles in that component's `<style scoped>` block.
- Use descriptive classes for elements that need styling. Avoid broad global element rules such as `.content-page h1` when heading treatment should vary by page; use a page or component class instead.
- A scoped stylesheet does not automatically style elements rendered inside a child component. For child content such as `Markdown`, put presentation styles in the child, expose a styling option, or use Vue's `:deep()` selector deliberately.

Example shared shell styling:

```css
/* src/assets/main.css */
.content-page {
  min-height: 100vh;
  padding: clamp(2rem, 8vh, 5rem) 1.25rem;
  color: #edf5f2;
  background: linear-gradient(135deg, #071714 0%, #091d19 53%, #071512 100%);
}

.content-page > .content-header,
.content-page > .content-page__main,
.content-page > .content-footer {
  width: min(100%, 58rem);
  margin-inline: auto;
}
```

The shell spans the viewport so its background fills the page. Constrain the primary content and shared header/footer inside it to the same readable width.

Example route-only styling:

```vue
<style scoped>
.about-content h1 {
  margin-bottom: 1.5rem;
}
</style>
```

## Naming guidance

Use names that communicate a class's role:

- `content-page`: shared static content page shell
- `content-page__main`: primary content area within that shell
- `about-content`: About-specific content styling
- `live-page`: distinct live dashboard shell
