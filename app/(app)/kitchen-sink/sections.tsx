import { ColorSection } from "./color";
import { ComponentsSection } from "./components";
import { FormsSection } from "./forms";
import { IconsSection } from "./icons";
import { MotionSection } from "./motion";
import { ShapeSection } from "./shape";
import { TogetherSection } from "./together";
import { TypeSection } from "./type";

export default function Sections() {
  return (
    <div className="grid grid-cols-1 gap-16">
      <ColorSection />
      <TypeSection />
      <ShapeSection />
      <MotionSection />
      <IconsSection />
      <FormsSection />
      <ComponentsSection />
      <TogetherSection />
    </div>
  );
}
