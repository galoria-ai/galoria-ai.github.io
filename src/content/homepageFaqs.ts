import { product, site } from "@/config/product";

export const homepageFaqs = [
  {
    q: "How does Galoria organize pictures with AI?",
    a: "Galoria suggests folders for photos, screenshots and receipts on Windows 10 and 11. It uses filenames, folder context, image metadata and optional visual captions generated on your PC. Review each destination and choose Move or Keep.",
  },
  {
    q: "Does Galoria upload my photos?",
    a: "No. Galoria's organization workflow analyzes supported image files locally on your computer instead of uploading them to a cloud organizer.",
  },
  {
    q: "Can I preview changes before images move?",
    a: "Yes. Preview leaves originals in place. Once you approve a move, Galoria moves the original into Image Organizer Output inside the selected folder. Choose Keep to leave a file at its current path.",
  },
  {
    q: "Can I undo changes?",
    a: "With a valid license, you can undo the latest operation using local history if the moved files are still available. Keep a separate backup of important pictures.",
  },
  {
    q: "Does it require a subscription?",
    a: `No. Galoria is offered as a one-time ${product.price.display} purchase rather than a recurring subscription.`,
  },
  {
    q: "Which operating systems are supported?",
    a: "Galoria supports Windows 10 and Windows 11.",
  },
  {
    q: "What kinds of images can it organize?",
    a: `Galoria discovers image files with formats including ${product.supportedFileTypes.Images.join(", ")}. Discovery does not guarantee that every decoder or visual-analysis step can read every file. Review the proposed categories and destinations for your screenshots, camera photos and other image folders.`,
  },
  {
    q: "Will Galoria categorize every image correctly?",
    a: "No. Galoria uses filename, folder context, metadata, dimensions and local visual signals when available. Visual analysis is bounded, so ambiguous images can need manual review. Inspect each proposed destination and choose Move or Keep before applying changes.",
  },
  {
    q: "Does it work without internet?",
    a: "Image analysis and organization run locally. Internet access is needed for purchase, download, license activation and periodic license validation; local processing does not mean the license never needs to connect.",
  },
  {
    q: "How do I install it?",
    a: "Use the official purchase links on this page and follow the download and license instructions for your order. Start with a copied or noncritical image folder, inspect destinations and choose which images move. Ask support if download or activation instructions are missing.",
  },
  {
    q: "What happens if it does not work on my device?",
    a: `Check the installation and troubleshooting pages, then contact ${site.supportEmail} with your Windows version, downloaded filename, and exact error message if the problem continues.`,
  },
];

export const homepageHelpLinks = [
  { href: "/docs/supported-file-types/", label: "Supported formats and analysis limits" },
  { href: "/docs/how-it-works/", label: "Review workflow" },
  { href: "/docs/privacy/", label: "Local processing and licensing" },
];
