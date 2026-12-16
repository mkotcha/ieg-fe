import { AgGridReact } from "ag-grid-react";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { useEffect, useState } from "react";
import { Col, Container, Row } from "react-bootstrap";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { useAppSelector } from "../redux/hooks";
import { formatNumero, NOMI_MESI } from "../utils/formato";
import type { Pun as PunType, PunPod } from "../types";

// €/kWh: i PUN specifici hanno fino a 6 decimali
const colonnaFascia = <T,>(field: "f1" | "f2" | "f3"): ColDef<T> => ({
  field: field as ColDef<T>["field"],
  headerName: `${field.toUpperCase()} €/kWh`,
  type: "numericColumn",
  valueFormatter: p => formatNumero(p.value, 6),
});

// mese per nome; filtro e ordinamento restano sul numero
const colonnaMese = <T,>(): ColDef<T> => ({
  field: "mese" as ColDef<T>["field"],
  headerName: "Mese",
  filter: true,
  valueFormatter: p => (p.value ? NOMI_MESI[p.value - 1] : ""),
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
      <Link to={`/fornitura/${p.value}`} className="text-decoration-none text-reset">
        {p.value}
      </Link>
    ),
  },
  {
    field: "ragioneSociale",
    headerName: "Cliente",
    filter: true,
    cellRenderer: (p: ICellRendererParams<PunPod, string>) => (
      <Link to={`/cliente/${p.data?.clienteId}`} className="text-decoration-none text-reset">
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
const Pun = () => {
  const token = useAppSelector(state => state.auth.token);
  const navigate = useNavigate();
  const [generali, setGenerali] = useState<PunType[]>([]);
  const [specifici, setSpecifici] = useState<PunPod[]>([]);

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }
    const api = import.meta.env.VITE_REACT_APP_API_URL;
    const headers = { Authorization: `Bearer ${token}` };
    axios.get<PunType[]>(`${api}/pun`, { headers }).then(r => setGenerali(r.data));
    axios.get<PunPod[]>(`${api}/pun/pod`, { headers }).then(r => setSpecifici(r.data));
  }, [token, navigate]);

  const autoSizeStrategy = { type: "fitCellContents" } as const;

  return (
    <Container fluid className="flex-grow-1">
      <div className="d-flex flex-column h-100">
        <h1>PUN</h1>
        <Row className="flex-grow-1">
          <Col lg={4} className="d-flex flex-column mb-3">
            <h5>Generali</h5>
            <div className="ag-theme-quartz-dark flex-grow-1" style={{ minHeight: 400 }}>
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
              Specifici per POD <small className="text-secondary">(prevalgono su quello generale del mese)</small>
            </h5>
            <div className="ag-theme-quartz-dark flex-grow-1" style={{ minHeight: 400 }}>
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
    </Container>
  );
};

export default Pun;
