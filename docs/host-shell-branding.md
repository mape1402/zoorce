# Host-owned shell branding

EC-11 extends the shared sidebar without requiring hosts to copy its Razor view.
Existing consumers retain their default text mark, `/` home destination, subtitle
and status presentation.

```csharp
services.AddRazorPages().AddZoorceWebUI(shell =>
{
    shell.ApplicationName = "KnOwl";
    shell.HomeUrl = "~/company/home";
    shell.BrandImageUrl = "~/assets/owl.svg";
    shell.BrandIconCssClass = "bi bi-hexagon-fill";
    shell.BrandSubtitle = null;
    shell.ShowSidebarStatus = false;
});
```

An image takes precedence over icon classes and then the text mark. The product
name remains the accessible link label, and the decorative image has an empty
alternative. Images preserve their aspect ratio within the existing brand mark.
The home URL is resolved through MVC's content URL helper, so `~/` respects a host
PathBase. Unsafe navigation schemes and protocol-relative URLs are rejected at
the component boundary.

Hosts can replace `SidebarStatusTitle` and `SidebarStatusDescription`, or disable
the entire status block with `ShowSidebarStatus=false` when no live availability
signal exists. Null/blank subtitle/status copy is omitted. KnOwl retains ownership
of its application identity, home configuration and actual domain status.

Validation: existing Zoorce tests plus granular destination/branding behavior tests;
actual desktop/mobile and image/home-link rendering are qualified in the owning
KnOwl UI feature. CSS is regenerated with `npm run css:build`.
