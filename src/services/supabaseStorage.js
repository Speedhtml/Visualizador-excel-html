import { createClient } from '@supabase/supabase-js';
import { SUPABASE_CONFIG } from '../firebase';

const supabase = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);

export const uploadFileToSupabase = async (file) => {
  try {
    const timestamp = new Date().getTime();
    const fileName = `${timestamp}_${file.name}`;
    const filePath = `excel-files/${fileName}`;

    const { data, error } = await supabase.storage
      .from('excel-files')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) {
      throw new Error(error.message);
    }

    const { data: urlData } = supabase.storage
      .from('excel-files')
      .getPublicUrl(filePath);

    return {
      name: fileName,
      downloadUrl: urlData.publicUrl,
      path: filePath
    };
  } catch (error) {
    throw new Error(`Erro no upload: ${error.message}`);
  }
};

export const listFilesFromSupabase = async () => {
  try {
    const { data, error } = await supabase.storage
      .from('excel-files')
      .list('excel-files', {
        limit: 100,
        offset: 0,
        sortBy: { column: 'created_at', order: 'desc' }
      });

    if (error) {
      throw new Error(error.message);
    }

    const excelFiles = data
      .filter(file => file.name.endsWith('.xlsx') || file.name.endsWith('.xls') || file.name.endsWith('.json')) 
      .map(file => {
        const { data: urlData } = supabase.storage
          .from('excel-files')
          .getPublicUrl(`excel-files/${file.name}`);
        
        return {
          name: file.name,
          downloadUrl: urlData.publicUrl,
          path: `excel-files/${file.name}`,
          size: file.metadata?.size || 0,
          created_at: file.created_at
        };
      });

    return excelFiles;
  } catch (error) {
    throw new Error(`Erro ao listar arquivos: ${error.message}`);
  }
};

export const downloadFileFromSupabase = async (downloadUrl, retries = 3) => {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(downloadUrl, {
        headers: {
          'Cache-Control': 'no-cache',
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      
      if (arrayBuffer.byteLength === 0) {
        throw new Error('Arquivo vazio recebido');
      }
      
      return arrayBuffer;
    } catch (error) {
      console.warn(`Tentativa ${i + 1} falhou:`, error.message);
      
      if (i === retries - 1) {
        throw new Error(`Erro no download após ${retries} tentativas: ${error.message}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
    }
  }
};

export const deleteFileFromSupabase = async (filePath) => {
  try {
    const { error } = await supabase.storage
      .from('excel-files')
      .remove([filePath]);

    if (error) {
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    throw new Error(`Erro ao deletar arquivo: ${error.message}`);
  }
};

