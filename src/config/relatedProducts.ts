import { product } from "./product";

const products = [
  {
    id: "foldora",
    name: "Foldora AI",
    description: "Preview suggested folders and clearer names for mixed files on Windows or macOS.",
    url: "https://foldoraai.com/",
    icon: "https://foldoraai.com/foldora-logo-32.png",
  },
  {
    id: "cleanora",
    name: "Cleanora AI",
    description: "Sort Windows downloads by file type and date, with a preview of each move.",
    url: "https://cleanoraai.com/",
    icon: "https://cleanoraai.com/icon-192.png",
  },
  {
    id: "galoria",
    name: "Galoria AI",
    description: "Organizes photos locally on Windows.",
    url: "https://galoriaai.com/",
    icon: "https://galoriaai.com/icon-192.png",
  },
];

export const relatedProducts = products.filter(
  (item) => item.id !== product.productName.toLowerCase(),
);
