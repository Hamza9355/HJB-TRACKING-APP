import React from 'react';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Chip, Box } from '@mui/material';

const DataTable = ({ columns, data = [], loading = false, onRowClick }) => {
  if (loading) {
    return <Box sx={{ p: 3, textAlign: 'center' }}>Chargement...</Box>;
  }

  if (data.length === 0) {
    return <Box sx={{ p: 3, textAlign: 'center', color: 'text.secondary' }}>Aucune donnée disponible</Box>;
  }

  const getStatusColor = (status) => {
    const statusMap = {
      'ACTIF': 'success',
      'En service': 'success',
      'MAINTENANCE': 'warning',
      'En maintenance': 'warning',
      'HORS_SERVICE': 'error',
      'Hors service': 'error',
      'OK': 'success',
      'EN_COURS': 'info',
      'WARNING_LOAD': 'warning',
      'WARNING_THEFT': 'error',
    };
    return statusMap[status] || 'default';
  };

  return (
    <TableContainer component={Paper} sx={{ border: '1px solid #e8eef5', borderRadius: 3, boxShadow: 'none' }}>
      <Table sx={{ minWidth: 760 }}>
        <TableHead>
          <TableRow sx={{ backgroundColor: '#f4f8fc' }}>
            {columns.map((column) => (
              <TableCell key={column.id} sx={{ color: '#53697c', fontWeight: 700, whiteSpace: 'nowrap' }}>
                {column.label}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {data.map((row, index) => (
            <TableRow
              key={row._id || index}
              sx={{
                '&:hover': { backgroundColor: '#f5faff' },
                cursor: onRowClick ? 'pointer' : 'default',
              }}
              onClick={() => onRowClick && onRowClick(row)}
            >
              {columns.map((column) => {
                const value = row[column.id];
                const isStatus = ['status', 'alert_status'].includes(column.id);

                return (
                  <TableCell key={column.id} sx={{ color: '#40566b', whiteSpace: 'nowrap' }}>
                    {isStatus ? (
                      <Chip
                        label={value}
                        color={getStatusColor(value)}
                        size="small"
                        sx={{ fontWeight: 'bold' }}
                      />
                    ) : (
                      value
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default DataTable;
