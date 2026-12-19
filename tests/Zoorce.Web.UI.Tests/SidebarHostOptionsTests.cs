using Microsoft.AspNetCore.Mvc.ViewComponents;
using Microsoft.Extensions.Options;
using Zoorce.Web.UI.Abstractions.Navigation;
using Zoorce.Web.UI.Layout;
using Zoorce.Web.UI.Layout.Components;

namespace Zoorce.Web.UI.Tests;

/// <summary>Verifies host destinations and optional branding at the shared sidebar boundary.</summary>
public sealed class SidebarHostOptionsTests
{
    [Theory]
    [InlineData("/company/home")]
    [InlineData("~/company/home")]
    [InlineData("https://example.com/home")]
    public void Sidebar_preserves_the_configured_host_destination(string destination)
    {
        var options = new ZoorceShellOptions { HomeUrl = destination };
        var component = new ZoorceSidebarNavigationViewComponent(Options.Create(options), new EmptyNavigationProvider());
        var result = Assert.IsType<ViewViewComponentResult>(component.Invoke());
        Assert.Equal(destination, Assert.IsType<ZoorceSidebarNavigationModel>(result.ViewData!.Model).Shell.HomeUrl);
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("//example.com")]
    [InlineData("")]
    public void Sidebar_rejects_unsafe_home_destinations(string destination)
    {
        var component = new ZoorceSidebarNavigationViewComponent(
            Options.Create(new ZoorceShellOptions { HomeUrl = destination }), new EmptyNavigationProvider());
        Assert.Throws<ArgumentException>(() => component.Invoke());
    }

    [Fact]
    public void Sidebar_accepts_host_branding_without_sample_status_copy()
    {
        var options = new ZoorceShellOptions
        {
            ApplicationName = "KnOwl", BrandImageUrl = "/owl.svg", BrandSubtitle = null,
            ShowSidebarStatus = false
        };
        var component = new ZoorceSidebarNavigationViewComponent(Options.Create(options), new EmptyNavigationProvider());
        var result = Assert.IsType<ViewViewComponentResult>(component.Invoke());
        var shell = Assert.IsType<ZoorceSidebarNavigationModel>(result.ViewData!.Model).Shell;
        Assert.False(shell.ShowSidebarStatus);
        Assert.Equal("/owl.svg", shell.BrandImageUrl);
    }

    private sealed class EmptyNavigationProvider : INavigationProvider
    {
        public IReadOnlyList<NavigationItem> GetItems() => [];
    }
}
