import FIRForm from "@/components/FIRForm";

export const metadata = {
  title: "Case Source Intelligence | JusticeRoute",
  description: "Ingest and analyze verbatim FIR source documents, map entities, and generate tailored tactical investigation roadmaps.",
};

export default function FIRPage() {
  return (
    <div className="py-6">
      <FIRForm />
    </div>
  );
}
