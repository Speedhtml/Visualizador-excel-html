import React, { useState, useEffect } from 'react';
import { signOut } from 'firebase/auth';
import * as XLSX from 'xlsx';
import { auth } from '../firebase';
import { listFilesFromSupabase, downloadFileFromSupabase } from '../services/supabaseStorage';

const View = ({ user }) => {
  useEffect(() => {
    document.body.className = 'internal-page';
    return () => {
      document.body.className = '';
    };
  }, []);
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState('');
  const [excelData, setExcelData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sheetsData, setSheetsData] = useState({});
  const [selectedSheetName, setSelectedSheetName] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage] = useState(50);

  useEffect(() => {
    document.body.className = 'internal-page';
    loadFileList();
    return () => {
      document.body.className = '';
    };
  }, []);

  const loadFileList = async () => {
    try {
      const fileList = await listFilesFromSupabase();
      setFiles(fileList.map(file => ({
        name: file.name,
        url: file.downloadUrl
      })));
    } catch (error) {
      setError('Erro ao carregar lista de arquivos: ' + error.message);
    }
  };

  const handleFileSelect = async (fileUrl) => {
    if (!fileUrl) {
      setExcelData([]);
      setSheetsData({});
      setSelectedSheetName('');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(fileUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type');
      let allSheetsData = {};

      if (contentType && contentType.includes('application/json')) {
        // Se for um arquivo JSON (o que esperamos após o upload processado)
        allSheetsData = await response.json();
      } else {
        // Se for um arquivo Excel binário (para compatibilidade com arquivos antigos ou uploads diretos)
        const arrayBuffer = await response.arrayBuffer();
        if (!arrayBuffer || arrayBuffer.byteLength === 0) {
          throw new Error('Arquivo vazio ou inválido');
        }
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('Nenhuma planilha encontrada no arquivo');
        }
        workbook.SheetNames.forEach(sheetName => {
          const worksheet = workbook.Sheets[sheetName];
          allSheetsData[sheetName] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        });
      }

      setSheetsData(allSheetsData);
      const firstSheet = Object.keys(allSheetsData)[0];
      if (firstSheet) {
        setSelectedSheetName(firstSheet);
        setExcelData(allSheetsData[firstSheet]);
        setCurrentPage(1);
      } else {
        setExcelData([]);
        setSelectedSheetName('');
        setCurrentPage(1);
      }
      setError('');
    } catch (error) {
      console.error('Erro detalhado:', error);
      setError(`Erro ao carregar arquivo: ${error.message}`);
      setExcelData([]);
      setSheetsData({});
      setSelectedSheetName('');
      setCurrentPage(1);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    signOut(auth);
  };

  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentData = excelData.length > 0 
      ? [excelData[0], ...excelData.slice(indexOfFirstRow + 1, indexOfLastRow + 1)] 
      : [];
  
  const totalPages = excelData.length > 0 ? Math.ceil((excelData.length - 1) / rowsPerPage) : 0;

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  const formatCellValue = (cell) => {
    if (typeof cell !== 'string') {
      return cell || '';
    }
  
    const dateRegex = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/;
    const match = cell.match(dateRegex);

    if (match) {
      const month = parseInt(match[1], 10);
      const day = parseInt(match[2], 10);
      let year = match[3] ? parseInt(match[3], 10) : null;

      if (year !== null && year < 100) {
        year = (year > (new Date().getFullYear() % 100) + 10) ? 1900 + year : 2000 + year; 
      }

      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) { 
        const dateObj = new Date(year, month - 1, day);
        if (dateObj.getMonth() === month - 1 && dateObj.getDate() === day) {
            return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
        }
      }
    }

    return cell;
  };

  return (
    <div className="container">
      <div className="header">
        <div className="header-logo">
          <img src="/logo.png" alt="SpeedMais" className="header-logo-image" />
          <h2>SpeedMais - Visualizador</h2>
        </div>
        <div className="user-info">
          <span className="user-email">Olá, {user.email}</span>
          <button onClick={handleLogout} className="btn logout-btn">
            Sair
          </button>
        </div>
      </div>

      <div style={{background: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)'}}>
        <div className="form-group">
          <label htmlFor="file-select">Selecionar arquivo para visualizar:</label>
          <select
            id="file-select"
            value={selectedFile}
            onChange={(e) => {
              setSelectedFile(e.target.value);
              handleFileSelect(e.target.value);
            }}
            style={{width: '100%', padding: '10px', border: '1px solid #ddd', borderRadius: '4px'}}
          >
            <option value="">-- Selecione um arquivo --</option>
            {files.map((file, index) => (
              <option key={index} value={file.url}>
                {file.name.replace(/^\d+_/, '')} 
              </option>
            ))}
          </select>
        </div>

        {loading && (
          <div className="loading">
            <div>🔄 Carregando arquivo...</div>
            <small>Isso pode levar alguns segundos</small>
          </div>
        )}
        {error && <div className="error">{error}</div>}

        {/* Seletor de Abas (Substituído por Tabs) */}
        {Object.keys(sheetsData).length > 0 && (
          <div className="sheet-tabs-container" style={{ marginBottom: '15px', display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid #ddd' }}>
            {Object.keys(sheetsData).map(sheetName => (
              <button
                key={sheetName}
                onClick={() => {
                  setSelectedSheetName(sheetName);
                  setExcelData(sheetsData[sheetName] || []);
                }}
                style={{
                  padding: '10px 15px',
                  border: 'none',
                  borderBottom: selectedSheetName === sheetName ? '2px solid #007bff' : 'none',
                  backgroundColor: selectedSheetName === sheetName ? '#e9ecef' : '#f8f9fa',
                  cursor: 'pointer',
                  marginRight: '2px',
                  fontWeight: selectedSheetName === sheetName ? 'bold' : 'normal',
                  borderRadius: '4px 4px 0 0',
                  outline: 'none',
                  transition: 'all 0.3s ease',
                }}
              >
                {sheetName}
              </button>
            ))}
          </div>
        )}

        {excelData.length > 0 && (
          <div className="table-container">
            <table className="excel-table">
              <tbody>
                {currentData.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      rowIndex === 0 ? (
                        <th key={cellIndex}>{formatCellValue(cell)}</th>
                      ) : (
                        <td key={cellIndex}>{formatCellValue(cell)}</td>
                      )
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination-controls" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '20px' }}>
            <button
              onClick={() => paginate(currentPage - 1)}
              disabled={currentPage === 1}
              style={{ padding: '8px 15px', margin: '0 5px', cursor: 'pointer', borderRadius: '4px', border: '1px solid #ddd', backgroundColor: '#f8f9fa' }}
            >
              Anterior
            </button>
            <span style={{ margin: '0 10px' }}>
              Página {currentPage} de {totalPages}
            </span>
            <button
              onClick={() => paginate(currentPage + 1)}
              disabled={currentPage === totalPages}
              style={{ padding: '8px 15px', margin: '0 5px', cursor: 'pointer', borderRadius: '4px', border: '1px solid #ddd', backgroundColor: '#f8f9fa' }}
            >
              Próxima
            </button>
          </div>
        )}

        {files.length === 0 && (
          <div className="empty-state">
            Nenhum arquivo disponível para visualização.
          </div>
        )}
      </div>
    </div>
  );
};



export default View;