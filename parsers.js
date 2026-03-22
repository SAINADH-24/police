/**
 * Parse a given File object based on its extension (CSV or XLSX)
 * @param {File} file 
 * @returns {Promise<Array<Object>>}
 */
export async function parseFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    
    if (ext === 'csv') {
        return parseCSV(file);
    } else if (ext === 'xlsx' || ext === 'xls') {
        return parseExcel(file);
    } else {
        throw new Error("Unsupported file format. Please upload CSV or Excel files.");
    }
}

function parseCSV(file) {
    return new Promise((resolve, reject) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true, // Auto-converts numbers and booleans
            complete: function(results) {
                if (results.errors.length > 0) {
                    console.warn("CSV Parsing issues:", results.errors);
                }
                resolve(results.data);
            },
            error: function(err) {
                reject(err);
            }
        });
    });
}

function parseExcel(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                // We assume data is in the first sheet
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const json = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
                resolve(json);
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = function() {
            reject(new Error("Failed to read Excel file."));
        };
        reader.readAsArrayBuffer(file);
    });
}
