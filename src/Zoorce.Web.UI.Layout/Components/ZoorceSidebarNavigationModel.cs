using Zoorce.Web.UI.Abstractions.Navigation;

namespace Zoorce.Web.UI.Layout.Components;

/// <summary>Supplies host-owned shell presentation and navigation to the shared sidebar.</summary>
public sealed record ZoorceSidebarNavigationModel(
    ZoorceShellOptions Shell,
    IReadOnlyList<NavigationItem> Items);
