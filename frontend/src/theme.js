import { createTheme } from '@mui/material/styles';

// Thème professionnel moderne
const theme = createTheme({
  palette: {
    primary: {
      main: '#00A8E0',
      light: '#54C6ED',
      dark: '#007FAF',
      contrastText: '#ffffff'
    },
    secondary: {
      main: '#F33232',
      light: '#FF7777',
      dark: '#C71F24',
      contrastText: '#ffffff'
    },
    success: {
      main: '#4caf50',
      light: '#81c784',
      dark: '#388e3c'
    },
    warning: {
      main: '#ff9800',
      light: '#ffb74d',
      dark: '#f57c00'
    },
    error: {
      main: '#f44336',
      light: '#ef5350',
      dark: '#d32f2f'
    },
    info: {
      main: '#2196f3',
      light: '#64b5f6',
      dark: '#1976d2'
    },
    background: {
      default: '#f4f8fc',
      paper: '#ffffff'
    },
    text: {
      primary: '#24384b',
      secondary: '#6f8192',
      disabled: '#bdbdbd'
    }
  },
  typography: {
    fontFamily: [
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif'
    ].join(','),
    h1: {
      fontSize: '2.5rem',
      fontWeight: 700,
      lineHeight: 1.2,
      color: '#24384b'
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 700,
      lineHeight: 1.3,
      color: '#24384b'
    },
    h3: {
      fontSize: '1.75rem',
      fontWeight: 600,
      lineHeight: 1.4,
      color: '#24384b'
    },
    h4: {
      fontSize: '1.5rem',
      fontWeight: 600,
      color: '#24384b'
    },
    h5: {
      fontSize: '1.25rem',
      fontWeight: 600,
      color: '#333333'
    },
    h6: {
      fontSize: '1rem',
      fontWeight: 600,
      color: '#333333'
    },
    body1: {
      fontSize: '1rem',
      lineHeight: 1.5,
      color: '#42576b'
    },
    body2: {
      fontSize: '0.875rem',
      lineHeight: 1.43,
      color: '#6f8192'
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
      fontSize: '0.95rem'
    },
    caption: {
      fontSize: '0.75rem',
      lineHeight: 1.66,
      color: '#999999'
    }
  },
  shape: {
    borderRadius: 8
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: 'none',
          fontWeight: 600,
          padding: '10px 24px',
          transition: 'all 0.3s ease'
        },
        contained: {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          '&:hover': {
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)'
          }
        },
        containedPrimary: {
          background: 'linear-gradient(135deg, #00A8E0 0%, #007FAF 100%)',
          '&:hover': {
            background: 'linear-gradient(135deg, #247DC3 0%, #125E98 100%)'
          }
        }
      }
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          transition: 'all 0.3s ease',
          '&:hover': {
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)'
          }
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)'
        }
      }
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
            '&:hover fieldset': {
              borderColor: '#00A8E0'
            }
          }
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 600
        }
      }
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontSize: '0.95rem'
        }
      }
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: 4,
          height: 6
        },
        bar: {
          borderRadius: 4
        }
      }
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          backgroundColor: '#f5f5f5'
        }
      }
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontWeight: 700,
          color: '#333333'
        }
      }
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(135deg, #00A8E0 0%, #007FAF 100%)',
          boxShadow: '0 4px 20px rgba(0, 168, 224, 0.2)'
        }
      }
    }
  }
});

export default theme;
