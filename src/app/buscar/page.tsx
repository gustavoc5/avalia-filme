import { SearchBox } from "@/components/SearchBox";

export default function BuscarPage() {
  return (
    <main className="section">
      <div className="section__head">
        <div>
          <h1>Buscar</h1>
          <p>Recentes, em cartaz e populares — ou digite o nome.</p>
        </div>
      </div>
      <SearchBox />
    </main>
  );
}
