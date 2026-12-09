import { SearchBox } from "@/components/SearchBox";

export default function BuscarPage() {
  return (
    <main className="section">
      <div className="section__head">
        <div>
          <h1>Buscar</h1>
          <p>
            Digite o nome do filme. Com TMDB configurado usa o catálogo ao vivo;
            sem chave, o app fica em modo amostra.
          </p>
        </div>
      </div>
      <SearchBox />
    </main>
  );
}
