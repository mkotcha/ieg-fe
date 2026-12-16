import { Button, Container } from "react-bootstrap";
import type { ColDef } from "ag-grid-community";
import axios from "axios";
import { useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { showAddClienteModalAction } from "../redux/actions";
import ClienteTipo from "./cellComponents/ClienteTipo";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector, useIsAdmin } from "../redux/hooks";
import type { Cliente, PagedResponse } from "../types";

const Clienti = () => {
  const token = useAppSelector(state => state.auth.token);
  const dispatch = useAppDispatch();
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const showAddClienteModal = useAppSelector(state => state.modal.showAddClienteModal);
  const showDeleteClienteModal = useAppSelector(state => state.modal.showDeleteClienteModal);

  const [rowData, setRowData] = useState<Cliente[]>([]);
  const [colDefs] = useState<ColDef<Cliente>[]>([
    {
      field: "ragioneSociale",
      headerName: "Ragione sociale",
      flex: 5,
      cellRenderer: ClienteTipo,
      filter: true,
    },
    {
      field: "active",
      headerName: "Attivo",
      filter: true,
      valueFormatter: p => (p.value ? "Sì" : "No"),
      filterValueGetter: p => (p.data?.active ? "Sì" : "No"),
    },
    { field: "pIva", flex: 2, filter: true },
    { field: "cf", flex: 2, filter: true },
    { field: "indirizzo", flex: 3 },
    { field: "cap", flex: 1 },
    { field: "provincia", flex: 1 },
    { field: "comune", flex: 2 },
    { field: "telefono", flex: 1 },
    { field: "email", flex: 1 },
  ]);

  const autoSizeStrategy = {
    type: "fitCellContents",
  } as const;

  useEffect(() => {
    const fetchClienti = async () => {
      const url = `${import.meta.env.VITE_REACT_APP_API_URL}/clienti?size=10000`;
      const response = await axios.get<PagedResponse<Cliente>>(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRowData(response.data.content);
    };
    if (!showAddClienteModal && !showDeleteClienteModal) {
      fetchClienti();
    }
  }, [showAddClienteModal, showDeleteClienteModal, token]);

  useEffect(() => {
    if (!token) {
      navigate("/login");
    }
  }, [token, navigate]);

  return (
    <>
      <Container fluid className="flex-grow-1">
        <div className="d-flex flex-column  h-100">
          <div className="d-flex align-items-center">
            <h1>Clienti</h1>
            {isAdmin && (
              <Button variant="primary" onClick={() => dispatch(showAddClienteModalAction())} className=" ms-auto me-2">
                Aggiungi cliente
              </Button>
            )}
          </div>
          <div className="ag-theme-quartz-dark flex-grow-1">
            {/* The AG Grid component */}
            <AgGridReact
              rowData={rowData}
              columnDefs={colDefs}
              autoSizeStrategy={autoSizeStrategy}
              enableCellTextSelection={true}
              rowClassRules={{ "opacity-50": p => p.data?.active === false }}
            />
          </div>
        </div>
      </Container>
    </>
  );
};

export default Clienti;
