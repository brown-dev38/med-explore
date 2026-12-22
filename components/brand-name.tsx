export function BrandName({ brand = "MedExplore Star" }: { brand?: string }) {
  if (brand === "MedExplore Star") {
    return (
      <>
        <span className="text-[#17392d]">MedExplore</span>{" "}
        <span className="text-[#eab308]">Star</span>
      </>
    );
  }

  return <span className="text-[#17392d]">{brand}</span>;
}
