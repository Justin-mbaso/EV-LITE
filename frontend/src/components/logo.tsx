import { BrandLogo } from "@/components/BrandLogo";

const Logo = () => {
  return (
    <div className="border-b border-slate-200/80 px-5 py-5">
      <div className="flex items-center gap-3">
        <BrandLogo />
      </div>
    </div>
  );
};

export default Logo;
