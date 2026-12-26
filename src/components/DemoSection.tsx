import { CheckCircle2, Eye, FolderSearch } from "lucide-react";
import firstTabImage from "../assets/galoria-first-tab.png";
import resultsImage from "../assets/galoria-results.png";

const workflow = [
  {
    icon: FolderSearch,
    title: "Analyze locally",
    description: "Inspect image metadata, folder context, and supported visual signals on the PC.",
  },
  {
    icon: Eye,
    title: "Review the plan",
    description: "Inspect proposed folders and choose Move or Keep for each image before applying.",
  },
  {
    icon: CheckCircle2,
    title: "Apply with control",
    description: "Confirm the reviewed moves, keep a local history log, and undo the latest operation.",
  },
];

const DemoSection = () => {
  return (
    <section id="demo" className="section-padding scroll-mt-20">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-foreground md:text-5xl">
            See Galoria on Windows
          </h2>

          <p className="mt-4 text-muted-foreground md:text-lg">
            The screenshots show the starting folder and the result. In between, you choose Move or Keep for each image before confirming.
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-6xl gap-6 md:grid-cols-2">
          <figure className="overflow-hidden rounded-xl border border-primary/20 bg-card shadow-2xl">
            <img src={firstTabImage} alt="Galoria AI opening screen for choosing a picture folder" width="1280" height="900" loading="lazy" className="h-auto w-full bg-background" />
            <figcaption className="px-5 py-4 text-sm text-muted-foreground">1. Select a folder to scan.</figcaption>
          </figure>
          <figure className="overflow-hidden rounded-xl border border-primary/20 bg-card shadow-2xl">
            <img src={resultsImage} alt="Galoria AI organized image output folder showing categories" width="1875" height="963" loading="lazy" className="h-auto w-full bg-background" />
            <figcaption className="px-5 py-4 text-sm text-muted-foreground">2. Check the output folder for the originals you chose to move.</figcaption>
          </figure>
        </div>

        <p className="mx-auto mt-4 max-w-xl text-center text-sm text-muted-foreground/90">
          <a href="#download" className="font-semibold text-primary underline underline-offset-4">See pricing and payment options</a>
        </p>
      </div>
    </section>
  );
};

export default DemoSection;
