import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */
import logo from "../assets/branding/jeqqi-logo.png?url";
import "./branding.css";

export function BrandLogo() {
  return <img className="brand-logo" src={logo} alt="" width="40" height="40"  data-layout-id={layoutEditingBuild ? "brand-logo-brand-logo-8626ea" : undefined}/>;
}
