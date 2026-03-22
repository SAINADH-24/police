/**
 * Central State Management for the Dashboard
 */
class DataStore {
    constructor() {
        this.data = {
            cdr: [],
            tower: [],
            ipdr: []
        };
        
        this.filters = {
            dateStart: null,
            dateEnd: null,
            targetNumber: ''
        };

        this.listeners = [];
    }

    /**
     * Subscribe to state changes
     * @param {Function} callback 
     */
    subscribe(callback) {
        this.listeners.push(callback);
    }

    /**
     * Notify all listeners
     */
    notify() {
        this.listeners.forEach(cb => cb(this.data, this.filters));
    }

    /**
     * Set data for a specific module
     * @param {'cdr' | 'tower' | 'ipdr'} type 
     * @param {Array<Object>} parsedData 
     */
    setData(type, parsedData) {
        if (this.data.hasOwnProperty(type)) {
            this.data[type] = parsedData;
            console.log(`[DataStore] Loaded ${parsedData.length} records into ${type.toUpperCase()}`);
            this.notify();
        }
    }

    /**
     * Update global filters
     * @param {Object} newFilters 
     */
    setFilters(newFilters) {
        this.filters = { ...this.filters, ...newFilters };
        console.log(`[DataStore] Filters updated:`, this.filters);
        this.notify();
    }

    /**
     * Get data filtered by global rules
     * @param {'cdr' | 'tower' | 'ipdr'} type 
     * @returns {Array<Object>} Filtered data
     */
    getFilteredData(type) {
        let dataset = this.data[type];
        
        // Example dynamic filtering (assuming generic normalized fields like 'date', 'number')
        // In reality, fields map to different names per dataset, which the analysis modules handle.
        // For strict filtering, we rely on the specific modules. This serves as raw data provider.
        return dataset;
    }
}

// Export a singleton instance
export const store = new DataStore();
