import PrivacyNotice from "@/components/PrivacyNotice";
import SearchForm from "@/components/SearchForm";

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-950 text-gray-100">
      <div className="w-full px-4 py-10">
        <h1 className="text-lg font-medium mb-6">DigiPrint</h1>
        <SearchForm />
        <PrivacyNotice />
      </div>
    </main>
  );
}
