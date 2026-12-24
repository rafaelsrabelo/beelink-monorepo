//! Which addresses are the manager's own. Pure, so it is tested without a window.

use tauri::Url;

/// The site the app opens. Another one is chosen when the app is built, never while it runs: an
/// installed app that could be pointed elsewhere would hand its bridge to whoever pointed it.
pub const ORIGIN: &str = match option_env!("BEELINK_ORIGIN") {
    Some(origin) => origin,
    None => "https://beelink.biz",
};

/// The page this app ships, which waits for the internet and then leaves for the site.
const SHELL_HOST: &str = "tauri.localhost";

pub fn is_site(url: &Url) -> bool {
    Url::parse(ORIGIN).is_ok_and(|site| site.origin() == url.origin())
}

/// Whether the app's own window may go there. Anything else opens in the person's browser.
pub fn stays_inside(url: &Url) -> bool {
    is_site(url) || url.scheme() == "tauri" || url.host_str() == Some(SHELL_HOST) || url.as_str() == "about:blank"
}

/// What may be handed to Windows to open: a web address, a phone or an e-mail, never a file or a program.
pub fn opens_outside(url: &Url) -> bool {
    matches!(url.scheme(), "https" | "http" | "mailto" | "tel" | "whatsapp")
}

/// A shop's slug, as the site writes one. What the page says goes into an address, so it is checked.
pub fn is_slug(shop: &str) -> bool {
    !shop.is_empty() && shop.len() <= 100 && shop.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// Where the app opens: the manager of the last shop, or the doorway that picks one.
pub fn start_of(shop: Option<&str>) -> String {
    match shop.filter(|shop| is_slug(shop)) {
        Some(shop) => format!("{ORIGIN}/admin/{shop}/gestor"),
        None => format!("{ORIGIN}/admin"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(text: &str) -> Url {
        Url::parse(text).unwrap()
    }

    #[test]
    fn only_the_site_and_the_shell_stay_inside() {
        assert!(stays_inside(&url(&format!("{ORIGIN}/login"))));
        assert!(stays_inside(&url("http://tauri.localhost/index.html")));
        assert!(!stays_inside(&url("https://wa.me/5585999999999")));
        assert!(!stays_inside(&url("https://beelink.biz.example.com/admin")));
        assert!(!stays_inside(&url("file:///C:/Windows/system32/calc.exe")));
    }

    #[test]
    fn windows_is_never_handed_a_file_or_a_program() {
        assert!(opens_outside(&url("https://wa.me/5585999999999")));
        assert!(!opens_outside(&url("file:///C:/Windows/system32/calc.exe")));
        assert!(!opens_outside(&url("ms-settings:privacy")));
        assert!(!opens_outside(&url("javascript:alert(1)")));
    }

    #[test]
    fn opens_the_last_shop_and_nothing_a_slug_could_not_be() {
        assert_eq!(start_of(Some("dindin-da-leia")), format!("{ORIGIN}/admin/dindin-da-leia/gestor"));
        assert_eq!(start_of(Some("../login")), format!("{ORIGIN}/admin"));
        assert_eq!(start_of(None), format!("{ORIGIN}/admin"));
    }
}
