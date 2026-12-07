import type { SourceCategory, RemovalGuide } from "./types";

const guides: Record<SourceCategory, RemovalGuide> = {
  socialMedia: {
    steps: [
      "Log into your account on the platform.",
      "Navigate to Settings > Privacy or Account Settings.",
      "Review and remove any public posts, photos, or bio details you want hidden.",
      "Adjust your profile visibility to private or friends-only.",
      "To fully remove your presence, look for 'Delete Account' or 'Deactivate Account' in settings.",
      "After deletion, search engines may still cache the page — request removal via Google's Remove Outdated Content tool.",
    ],
    links: [
      {
        label: "Facebook – Delete Your Account",
        url: "https://www.facebook.com/help/224562897555674",
      },
      {
        label: "Instagram – Delete Your Account",
        url: "https://help.instagram.com/370452623149242",
      },
      {
        label: "X (Twitter) – Deactivate Account",
        url: "https://help.twitter.com/en/managing-your-account/how-to-deactivate-twitter-account",
      },
      {
        label: "LinkedIn – Close Your Account",
        url: "https://www.linkedin.com/help/linkedin/answer/63",
      },
      {
        label: "TikTok – Delete Your Account",
        url: "https://support.tiktok.com/en/account-and-privacy/deleting-an-account",
      },
      {
        label: "Google – Remove Outdated Content",
        url: "https://search.google.com/search-console/remove-outdated-content",
      },
    ],
  },

  peopleSearch: {
    steps: [
      "Visit the people-search or data-broker site directly.",
      "Look for an 'Opt Out', 'Remove My Info', or 'Do Not Sell My Info' link (usually in the footer or privacy policy page).",
      "Follow their opt-out process — this typically requires submitting your name, URL of your listing, and an email for verification.",
      "Check your email and confirm the opt-out request.",
      "Repeat for each people-search site where your info appears (they do not share opt-outs).",
      "Re-check in 2–4 weeks to verify removal, and re-submit if the listing reappears.",
    ],
    links: [
      {
        label: "Spokeo – Opt Out",
        url: "https://www.spokeo.com/optout",
      },
      {
        label: "WhitePages – Opt Out",
        url: "https://www.whitepages.com/suppression-requests",
      },
      {
        label: "BeenVerified – Opt Out",
        url: "https://www.beenverified.com/faq/opt-out/",
      },
      {
        label: "PeopleFinder – Opt Out",
        url: "https://www.peoplefinder.com/optout",
      },
      {
        label: "Intelius – Opt Out",
        url: "https://www.intelius.com/opt-out",
      },
      {
        label: "Google – Remove Personal Info from Search",
        url: "https://support.google.com/websearch/answer/9673730",
      },
    ],
  },

  forum: {
    steps: [
      "Log into the forum or community site with your account.",
      "Navigate to your profile and review your post history.",
      "Delete or edit individual posts containing personal information.",
      "If the platform allows, change your display name or username to something anonymous.",
      "If you cannot delete posts, contact the forum administrator or moderator to request removal.",
      "Consider deleting your account entirely if the forum allows it (check Settings or contact support).",
    ],
    links: [
      {
        label: "Reddit – Delete Your Account",
        url: "https://support.reddithelp.com/hc/en-us/articles/16744132365844-How-do-I-delete-my-account",
      },
      {
        label: "Google – Remove Outdated Content",
        url: "https://search.google.com/search-console/remove-outdated-content",
      },
    ],
  },

  newsArticle: {
    steps: [
      "Contact the publication directly — look for a 'Contact Us' or 'Corrections' link on the article page.",
      "Email the editor or webmaster with a polite request to remove or anonymize your personal information, citing your reason.",
      "If the article contains inaccurate information, request a correction under the publication's editorial policy.",
      "If the publisher does not respond, you can request Google remove the page from search results (this does not remove the article itself, only search visibility).",
      "For EU/UK residents, consider a 'Right to Be Forgotten' request with the search engine.",
    ],
    links: [
      {
        label: "Google – Request to Remove Personal Info",
        url: "https://support.google.com/websearch/answer/9673730",
      },
      {
        label: "Google – Remove Outdated Content",
        url: "https://search.google.com/search-console/remove-outdated-content",
      },
      {
        label: "Bing – Content Removal Request",
        url: "https://www.bing.com/webmaster/tools/contentremoval",
      },
    ],
  },

  searchEngine: {
    steps: [
      "If a search result links to content you control, delete the content at its source first.",
      "Once the source content is removed, use Google's Remove Outdated Content tool to speed up de-indexing.",
      "For personal information (phone, address, ID numbers) showing in search results, use Google's personal info removal request form.",
      "For Bing, use the Bing Content Removal tool.",
      "Re-check search results in 1–2 weeks to confirm removal.",
    ],
    links: [
      {
        label: "Google – Remove Outdated Content",
        url: "https://search.google.com/search-console/remove-outdated-content",
      },
      {
        label: "Google – Remove Personal Info from Search",
        url: "https://support.google.com/websearch/answer/9673730",
      },
      {
        label: "Bing – Content Removal",
        url: "https://www.bing.com/webmaster/tools/contentremoval",
      },
    ],
  },

  other: {
    steps: [
      "Identify who controls the content (website owner, platform, or hosting provider).",
      "Look for a 'Contact Us', 'Privacy Policy', or 'Remove My Info' page on the site.",
      "Send a written request asking for the content or personal data to be removed.",
      "If the site does not respond, request search engines de-index the page so it no longer appears in results.",
      "Document all communications in case you need to escalate the request.",
    ],
    links: [
      {
        label: "Google – Remove Personal Info from Search",
        url: "https://support.google.com/websearch/answer/9673730",
      },
      {
        label: "Google – Remove Outdated Content",
        url: "https://search.google.com/search-console/remove-outdated-content",
      },
    ],
  },
};

export function getRemovalGuide(category: SourceCategory): RemovalGuide {
  return guides[category] ?? guides.other;
}

export function getAllGuides(): Record<SourceCategory, RemovalGuide> {
  return guides;
}
