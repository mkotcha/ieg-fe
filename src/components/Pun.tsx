import { AgGridReact } from "ag-grid-react";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { useEffect, useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Col,
  Container,
  Form,
  Modal,
  Row,
  Spinner,
} from "react-bootstrap";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { useAppSelector, useIsAdmin } from "../redux/hooks";
import { erroreApi } from "../utils/erroreApi";
import { formatNumero, NOMI_MESI } from "../utils/formato";
import type { EsitoPunPod, Pun as PunType, PunPod } from "../types";

// €/kWh: i PUN specifici hanno fino a 6 decimali
const colonnaFascia = <T,>(field: "f1" | "f2" | "f3"): ColDef<T> => ({
  field: field as ColDef<T>["field"],
  headerName: `${field.toUpperCase()} €/kWh`,
  type: "numericColumn",
  valueFormatter: (p) => formatNumero(p.value, 6),
});

// mese per nome; filtro e ordinamento restano sul numero
const colonnaMese = <T,>(): ColDef<T> => ({
  field: "mese" as ColDef<T>["field"],
  headerName: "Mese",
  filter: true,
  valueFormatter: (p) => (p.value ? NOMI_MESI[p.value - 1] : ""),
});

const colonneGenerali: ColDef<PunType>[] = [
  colonnaMese<PunType>(),
  { field: "anno", headerName: "Anno", filter: true },
  colonnaFascia<PunType>("f1"),
  colonnaFascia<PunType>("f2"),
  colonnaFascia<PunType>("f3"),
];

const colonneSpecifici: ColDef<PunPod>[] = [
  {
    field: "pod",
    headerName: "POD",
    filter: true,
    cellRenderer: (p: ICellRendererParams<PunPod, string>) => (
      <Link
        to={`/fornitura/${p.value}`}
        className="text-decoration-none text-reset"
      >
        {p.value}
      </Link>
    ),
  },
  {
    field: "ragioneSociale",
    headerName: "Cliente",
    filter: true,
    cellRenderer: (p: ICellRendererParams<PunPod, string>) => (
      <Link
        to={`/cliente/${p.data?.clienteId}`}
        className="text-decoration-none text-reset"
      >
        {p.value}
      </Link>
    ),
  },
  colonnaMese<PunPod>(),
  { field: "anno", headerName: "Anno", filter: true },
  colonnaFascia<PunPod>("f1"),
  colonnaFascia<PunPod>("f2"),
  colonnaFascia<PunPod>("f3"),
];

/**
 * PUN generali del mese e PUN specifici per POD (questi prevalgono su quello generale nella fattura del POD).
 * Sola lettura: i valori si inseriscono nel database.
 */
// mese precedente a oggi: di solito quello da fatturare
const mesePrecedente = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return { mese: d.getMonth() + 1, anno: d.getFullYear() };
};

const ANNI = Array.from(
  { length: 6 },
  (_, i) => new Date().getFullYear() + 1 - i,
);

const Pun = () => {
  const token = useAppSelector((state) => state.auth.token);
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [generali, setGenerali] = useState<PunType[]>([]);
  const [specifici, setSpecifici] = useState<PunPod[]>([]);
  // cambia per ricaricare le tabelle dopo un inserimento o un aggiornamento
  const [aggiornamento, setAggiornamento] = useState(0);
  const [mese, setMese] = useState(mesePrecedente().mese);
  const [anno, setAnno] = useState(mesePrecedente().anno);
  const [showGenerale, setShowGenerale] = useState(false);
  const [fasce, setFasce] = useState({ f1: "", f2: "", f3: "" });
  const [salvataggio, setSalvataggio] = useState(false);
  const [erroreGenerale, setErroreGenerale] = useState<string | null>(null);
  const [inAggiornamento, setInAggiornamento] = useState(false);
  const [esito, setEsito] = useState<EsitoPunPod | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  const api = import.meta.env.VITE_REACT_APP_API_URL;
  const headers = { Authorization: `Bearer ${token}` };
  const nomeMese = `${NOMI_MESI[mese - 1]} ${anno}`;
  const generaleDelMese = generali.find(
    (p) => p.mese === mese && p.anno === anno,
  );

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    const h = { Authorization: `Bearer ${token}` };
    axios
      .get<PunType[]>(`${api}/pun`, { headers: h })
      .then((r) => setGenerali(r.data));
    axios
      .get<PunPod[]>(`${api}/pun/pod`, { headers: h })
      .then((r) => setSpecifici(r.data));
  }, [token, navigate, api, aggiornamento]);

  // il form parte dai valori già salvati per il mese, se ci sono
  const apriGenerale = () => {
    const fmt = (n?: number) => (n === undefined ? "" : String(n));
    setFasce({
      f1: fmt(generaleDelMese?.f1),
      f2: fmt(generaleDelMese?.f2),
      f3: fmt(generaleDelMese?.f3),
    });
    setErroreGenerale(null);
    setShowGenerale(true);
  };

  const salvaGenerale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSalvataggio(true);
    setErroreGenerale(null);
    try {
      const numero = (v: string) =>
        v.trim() === "" ? null : Number(v.trim().replace(",", "."));
      await axios.post(
        `${api}/pun`,
        {
          mese,
          anno,
          f1: numero(fasce.f1),
          f2: numero(fasce.f2),
          f3: numero(fasce.f3),
        },
        { headers },
      );
      setShowGenerale(false);
      setAggiornamento((n) => n + 1);
    } catch (error) {
      setErroreGenerale(
        erroreApi(error, "Errore nel salvataggio del PUN generale"),
      );
    } finally {
      setSalvataggio(false);
    }
  };

  const aggiornaSpecifici = async () => {
    setInAggiornamento(true);
    setEsito(null);
    setErrore(null);
    try {
      const r = await axios.post<EsitoPunPod>(
        `${api}/pun/pod/aggiorna?mese=${mese}&anno=${anno}`,
        null,
        { headers },
      );
      setEsito(r.data);
      setAggiornamento((n) => n + 1);
    } catch (error) {
      setErrore(
        erroreApi(error, "Errore nell'aggiornamento dei PUN specifici"),
      );
    } finally {
      setInAggiornamento(false);
    }
  };

  const autoSizeStrategy = { type: "fitCellContents" } as const;

  return (
    <Container fluid className="flex-grow-1">
      <div className="d-flex flex-column h-100">
        <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
          <h1 className="me-3 mb-0">PUN</h1>
          {isAdmin && (
            <>
              <Form.Select
                size="sm"
                style={{ width: "auto" }}
                value={mese}
                onChange={(e) => setMese(Number(e.target.value))}
              >
                {NOMI_MESI.map((n, i) => (
                  <option key={n} value={i + 1}>
                    {n}
                  </option>
                ))}
              </Form.Select>
              <Form.Select
                size="sm"
                style={{ width: "auto" }}
                value={anno}
                onChange={(e) => setAnno(Number(e.target.value))}
              >
                {ANNI.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Form.Select>
              <Button size="sm" variant="primary" onClick={apriGenerale}>
                {generaleDelMese ? "Modifica" : "Aggiungi"} PUN generale
              </Button>
              <Button
                size="sm"
                variant="outline-primary"
                onClick={aggiornaSpecifici}
                disabled={inAggiornamento || !generaleDelMese}
                title={
                  generaleDelMese
                    ? "prezzi ACQUISTO PUN F1-F3 per POD dalla fattura del fornitore importata per il mese"
                    : "inserisci prima il PUN generale del mese"
                }
              >
                {inAggiornamento ? (
                  <Spinner animation="border" size="sm" />
                ) : (
                  "Aggiorna PUN specifici dal fornitore"
                )}
              </Button>
              {!generaleDelMese && (
                <small className="text-warning">
                  manca il PUN generale di {nomeMese}
                </small>
              )}
            </>
          )}
        </div>
        {errore && (
          <Alert
            variant="danger"
            className="py-2"
            dismissible
            onClose={() => setErrore(null)}
          >
            {errore}
          </Alert>
        )}
        {esito && (
          <Alert
            variant="success"
            className="py-2"
            dismissible
            onClose={() => setEsito(null)}
          >
            PUN specifici di {NOMI_MESI[esito.mese - 1]} {esito.anno}:{" "}
            {esito.inseriti} inseriti, {esito.aggiornati} aggiornati,{" "}
            {esito.invariati} invariati, {esito.ugualiAlGenerale} uguali al
            generale (non inseriti
            {esito.rimossi > 0 && <>, {esito.rimossi} rimossi</>})
            {esito.podNonInAnagrafica.length > 0 && (
              <>
                {" "}
                · POD non in anagrafica: {esito.podNonInAnagrafica.join(", ")}
              </>
            )}
            {esito.podIncompleti.length > 0 && (
              <> · POD senza tutte le fasce: {esito.podIncompleti.join(", ")}</>
            )}
          </Alert>
        )}
        <Row className="flex-grow-1">
          <Col lg={4} className="d-flex flex-column mb-3">
            <h5>Generali</h5>
            <div
              className="ag-theme-quartz-dark flex-grow-1"
              style={{ minHeight: 400 }}
            >
              <AgGridReact
                rowData={generali}
                columnDefs={colonneGenerali}
                autoSizeStrategy={autoSizeStrategy}
                enableCellTextSelection={true}
              />
            </div>
          </Col>
          <Col lg={8} className="d-flex flex-column mb-3">
            <h5>
              Specifici per POD{" "}
              <small className="text-secondary">
                (prevalgono su quello generale del mese)
              </small>
            </h5>
            <div
              className="ag-theme-quartz-dark flex-grow-1"
              style={{ minHeight: 400 }}
            >
              <AgGridReact
                rowData={specifici}
                columnDefs={colonneSpecifici}
                autoSizeStrategy={autoSizeStrategy}
                enableCellTextSelection={true}
              />
            </div>
          </Col>
        </Row>
      </div>

      <Modal show={showGenerale} onHide={() => setShowGenerale(false)}>
        <Modal.Header closeButton>
          <Modal.Title>PUN generale di {nomeMese}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={salvaGenerale}>
            <Row>
              {(["f1", "f2", "f3"] as const).map((f) => (
                <Form.Group
                  as={Col}
                  key={f}
                  className="mb-3"
                  controlId={`pun-${f}`}
                >
                  <Form.Label>{f.toUpperCase()} €/kWh</Form.Label>
                  <Form.Control
                    type="text"
                    inputMode="decimal"
                    placeholder="0,12345"
                    value={fasce[f]}
                    onChange={(e) =>
                      setFasce((prev) => ({ ...prev, [f]: e.target.value }))
                    }
                  />
                </Form.Group>
              ))}
            </Row>
            <p className="small text-secondary">
              I PUN specifici del mese uguali a questi vengono rimossi: per quei
              POD vale il generale.
            </p>
            {erroreGenerale && (
              <Alert variant="danger" className="py-2">
                {erroreGenerale}
              </Alert>
            )}
            <Button type="submit" disabled={salvataggio}>
              {salvataggio ? (
                <Spinner animation="border" size="sm" />
              ) : generaleDelMese ? (
                "Aggiorna"
              ) : (
                "Aggiungi"
              )}
            </Button>
          </Form>
        </Modal.Body>
      </Modal>
    </Container>
  );
};

export default Pun;
