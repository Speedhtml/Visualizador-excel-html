import React, { useState, useEffect } from 'react';
import { signOut } from 'firebase/auth';
import * as XLSX from 'xlsx'; 
import { auth } from '../firebase';
import { uploadFileToSupabase, listFilesFromSupabase, deleteFileFromSupabase } from '../services/supabaseStorage';

const Upload = ({ user }) => {
  useEffect(() => {
    document.body.className = 'internal-page';
    loadFileList();
    return () => {
      document.body.className = '';
    };
  }, []);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  
  const [files, setFiles] = useState([]);
  const [selectedFileToDelete, setSelectedFileToDelete] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState('');

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && (selectedFile.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || 
                         selectedFile.type === 'application/vnd.ms-excel')) {
      setFile(selectedFile);
      setMessage('');
    } else {
      setMessage('Por favor, selecione um arquivo Excel (.xlsx ou .xls)');
      setFile(null);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;

    setUploading(true);
    setMessage('');

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = e.target.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const allSheetsData = {};

        const isRowEmpty = (row) => {
            return row.every(cell => cell === null || cell === undefined || (typeof cell === 'string' && cell.trim() === ''));
        };

        workbook.SheetNames.forEach(sheetName => {
          const worksheet = workbook.Sheets[sheetName];
          const sheetData = [];
          const range = XLSX.utils.decode_range(worksheet['!ref']);

          for (let R = range.s.r; R <= range.e.r; ++R) {
            const row = [];
            for (let C = range.s.c; C <= range.e.c; ++C) {
              const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
              const cell = worksheet[cellAddress];
              const formattedValue = cell ? XLSX.utils.format_cell(cell) : null;

              row.push(formattedValue);
            }
            sheetData.push(row);
          }
          
          let filteredJsonData = [];
          if (sheetData.length > 0) {
              const headerRow = sheetData[0];
              const dataRows = sheetData.slice(1);

              const filteredDataRows = dataRows.filter(row => !isRowEmpty(row));
              filteredJsonData = [headerRow, ...filteredDataRows];
          }

          allSheetsData[sheetName] = filteredJsonData;
        });

        const originalFileName = file.name;
        const jsonFileName = originalFileName.replace(/\.xlsx$/i, '.json').replace(/\.xls$/i, '.json');
        
        const sanitizedFileName = jsonFileName
            .replace(/\s/g, '-') 
            .replace(/[^a-zA-Z0-9._-]/g, ''); 

        const finalFileName = `${Date.now()}_${sanitizedFileName}`;
        
        const jsonContent = JSON.stringify(allSheetsData);
        
        const jsonFile = new File([jsonContent], finalFileName, { type: 'application/json' });

        await uploadFileToSupabase(jsonFile);
        await handleUploadSuccess();
      };
      reader.readAsArrayBuffer(file);
    } catch (error) {
      setMessage('Erro ao enviar arquivo: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const loadFileList = async () => {
    try {
      const fileList = await listFilesFromSupabase();
      setFiles(fileList);
    } catch (error) {
      console.error('Erro ao carregar arquivos:', error);
    }
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    if (!selectedFileToDelete) return;

    setDeleting(true);
    setDeleteMessage('');

    try {
      const fileToDelete = files.find(f => f.path === selectedFileToDelete);
      await deleteFileFromSupabase(selectedFileToDelete);
      setDeleteMessage(`Arquivo "${fileToDelete.name.replace(/^\d+_/, '')}" excluído com sucesso!`);
      setSelectedFileToDelete('');
      await loadFileList();
    } catch (error) {
      setDeleteMessage('Erro ao excluir arquivo: ' + error.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleUploadSuccess = async () => {
    setMessage('Arquivo enviado com sucesso!');
    setFile(null);
    document.getElementById('file-input').value = '';
    await loadFileList();
  };

  const handleLogout = () => {
    signOut(auth);
  };

  return (
    <div className="container">
      <div className="header">
        <div className="header-logo">
          <img src="/logo.png" alt="SpeedMais" className="header-logo-image" />
          <h2>SpeedMais - Admin</h2>
        </div>
        <div className="user-info">
          <span className="user-email">Olá, {user.email}</span>
          <button onClick={handleLogout} className="btn logout-btn">
            Sair
          </button>
        </div>
      </div>

      <div className="admin-containers">
        <div className="admin-card">
          <form className="upload-form" onSubmit={handleUpload}>
            <h3>📤 Enviar Arquivo Excel</h3>
          
            <div className="form-group">
              <label htmlFor="file-input">Selecionar arquivo Excel:</label>
              <input
                type="file"
                id="file-input"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                required
              />
            </div>

            <button type="submit" className="btn" disabled={!file || uploading}>
              {uploading ? 'Enviando...' : 'Enviar Arquivo'}
            </button>

            {message && (
              <div className={message.includes('sucesso') ? 'success' : 'error'}>
                {message}
              </div>
            )}
          </form>
        </div>

        <div className="admin-card">
          <form className="delete-form" onSubmit={handleDelete}>
            <h3>🗑️ Excluir Arquivo</h3>
          
            <div className="form-group">
              <label htmlFor="file-select-delete">Selecionar arquivo para excluir:</label>
              <select
                id="file-select-delete"
                value={selectedFileToDelete}
                onChange={(e) => setSelectedFileToDelete(e.target.value)}
                required
              >
                <option value="">-- Selecione um arquivo --</option>
                {files.map((file, index) => (
                  <option key={index} value={file.path}>
                    {file.name.replace(/^\d+_/, '')} 
                  </option>
                ))}
              </select>
            </div>

            <button 
              type="submit" 
              className="btn btn-danger" 
              disabled={!selectedFileToDelete || deleting}
            >
              {deleting ? 'Excluindo...' : 'Excluir Arquivo'}
            </button>

            {deleteMessage && (
              <div className={deleteMessage.includes('sucesso') ? 'success' : 'error'}>
                {deleteMessage}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};



export default Upload;