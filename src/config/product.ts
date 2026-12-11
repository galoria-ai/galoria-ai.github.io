export const site = {
  name: "Galoria AI",
  productName: "Galoria",
  url: "https://galoriaai.com",
  helpHref: "/#faq",
  supportEmail: "support@computoraai.com",
  analyticsMeasurementId: "",
};

export const product = {
  productName: "Galoria",
  price: {
    amount: 14.99,
    display: "$14.99",
    referenceDisplay: "$44",
    label: "Early-adopter price",
  },
  checkoutUrl: "https://computora.gumroad.com/l/galoria",
  paypalUrl: "https://www.paypal.com/ncp/payment/PZLZBDJK2C6FE",
  downloadHref: "#download",
  platforms: {
    supported: ["Windows 10", "Windows 11"],
    positioning: "Windows-only AI photo organizer",
    requirements: [
      "Windows 10 or Windows 11",
      "Local access to the folders you choose to scan",
      "Enough free disk space for moved image files",
      "Internet access for license activation and periodic license validation; image analysis and planning run locally",
    ],
  },
  claims: [
    "Scans image folders locally before any move is allowed",
    "Shows exact destinations, reasons, and conflict status in preview",
    "Lets you exclude items before confirmation",
    "Writes a local audit trail and supports undo",
    "The app workflow requires license activation",
  ],
  folders: [
    "Downloads",
    "Pictures",
    "Screenshots",
    "Camera Roll",
    "project folders",
    "archives",
    "memes",
    "mixed image folders",
  ],
  supportedFileTypes: {
    Images: ["JPG", "JPEG", "PNG", "WEBP", "GIF", "BMP", "TIFF", "HEIC", "HEIF"],
  },
};

export function checkoutUrl(): string {
  return product.downloadHref;
}

export function absoluteUrl(route = ""): string {
  return `${site.url}/${route ? `${route.replace(/^\/|\/$/g, "")}/` : ""}`;
}
