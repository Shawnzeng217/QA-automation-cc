import React, { useState, useEffect } from 'react';
import { Upload, Play, CheckCircle, XCircle, AlertCircle, ChevronRight, FileText, Database, Code } from 'lucide-react';
import axios from 'axios';

const API_BASE = 'http://localhost:3001/api';

const HighlightedJson = ({ data, diffs = [], mode, path = '', level = 0, suffix = "" }) => {
  if (data === null) return <span className="text-gray-500">null{suffix}</span>;
  if (typeof data !== 'object') {
    const isString = typeof data === 'string';
    const isNumber = typeof data === 'number';
    const isBoolean = typeof data === 'boolean';
    
    let colorClass = "text-purple-400"; // Default (numbers/booleans)
    if (isString) colorClass = "text-orange-300";
    
    return <span className={colorClass}>{isString ? `"${data}"` : String(data)}{suffix}</span>;
  }

  const isArray = Array.isArray(data);
  const openBracket = isArray ? '[' : '{';
  const closeBracket = isArray ? ']' : '}';
  const indent = '  '.repeat(level);

  return (
    <div className="font-mono text-[15px]">
      <span className="text-white">{openBracket}</span>
      <div className="space-y-0.5">
        {Object.entries(data).map(([key, value], index, array) => {
          const currentPath = path ? `${path}.${key}` : key;
          
          // Check for diff status
          const diff = diffs.find(d => d.path === currentPath);
          const isMatch = diff?.match;
          const isMismatch = diff && !diff.match;
          
          let rowClass = "group flex py-0.5 px-2 -ml-2 rounded transition-colors";
          if (isMismatch) rowClass += " bg-red-900/40 border-l-4 border-red-500";
          else if (isMatch) rowClass += " bg-green-900/30 border-l-4 border-green-500";
          else rowClass += " hover:bg-white/5";

          return (
            <div key={key} className={rowClass}>
              <span className="text-gray-500 mr-2">{indent}  </span>
              {!isArray && <span className="text-blue-300">"{key}"</span>}
              {!isArray && <span className="text-white mr-2">:</span>}
              <HighlightedJson 
                data={value} 
                diffs={diffs} 
                mode={mode} 
                path={currentPath} 
                level={level + 1} 
                suffix={index < array.length - 1 ? "," : ""}
              />
            </div>
          );
        })}
      </div>
      <span className="text-white">{indent}{closeBracket}{suffix}</span>
    </div>
  );
};

const App = () => {
  const [file, setFile] = useState(null);
  const [testCases, setTestCases] = useState([]);
  const [selectedRefs, setSelectedRefs] = useState([]);
  const [results, setResults] = useState({});
  const [isRunning, setIsRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileUpload = async (eOrFile) => {
    const uploadedFile = eOrFile.target ? eOrFile.target.files[0] : eOrFile;
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setLoading(true);

    const formData = new FormData();
    formData.append('file', uploadedFile);

    try {
      const res = await axios.post(`${API_BASE}/upload`, formData);
      console.log("Upload Success. Parsed cases:", res.data.testCases);
      if (res.data.testCases && res.data.testCases.length > 0) {
        setTestCases(res.data.testCases);
        setSelectedRefs([]); // Reset to empty by default
      } else {
        console.warn("No test cases found in response.");
      }
    } catch (err) {
      console.error("Upload failed", err);
      alert("Failed to upload/parse CSV. Check console for details.");
    } finally {
      setLoading(false);
      setIsDragging(false);
    }
  };

  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) handleFileUpload(droppedFile);
  };

  const toggleSelectAll = () => {
    if (selectedRefs.length === testCases.length) {
      setSelectedRefs([]);
    } else {
      setSelectedRefs(testCases.map(tc => tc.ref));
    }
  };

  const toggleRef = (ref) => {
    setSelectedRefs(prev =>
      prev.includes(ref) ? prev.filter(r => r !== ref) : [...prev, ref]
    );
  };

  const runTests = async () => {
    setIsRunning(true);
    
    // Initialize all selected as 'waiting'
    const initialResults = {};
    selectedRefs.forEach(ref => {
      initialResults[ref] = { status: 'waiting' };
    });
    setResults(prev => ({ ...prev, ...initialResults }));

    // Crucial: Follow the user's selection ORDER
    for (let i = 0; i < selectedRefs.length; i++) {
      const ref = selectedRefs[i];
      const tc = testCases.find(t => t.ref === ref);
      if (!tc) continue;

      setResults(prev => ({ ...prev, [ref]: { status: 'running' } }));
      
      try {
        const res = await axios.post(`${API_BASE}/run-test`, tc);
        setResults(prev => ({ ...prev, [ref]: { status: 'done', data: res.data } }));
      } catch (err) {
        setResults(prev => ({ ...prev, [ref]: { status: 'error', error: err.message } }));
      }

      // Cool-down interval between tests
      if (i < selectedRefs.length - 1) {
        const nextRef = selectedRefs[i+1];
        setResults(prev => ({ ...prev, [nextRef]: { status: 'cooling' } }));
        // Increased to 12s (+20% buffer) for extreme stability
        await new Promise(r => setTimeout(r, 12000));
      }
    }
    setIsRunning(false);
  };

  const runSingleTest = async (ref) => {
    const tc = testCases.find(t => t.ref === ref);
    if (!tc) return;

    setResults(prev => ({ ...prev, [ref]: { status: 'running' } }));
    setIsRunning(true);
    try {
      const res = await axios.post(`${API_BASE}/run-test`, tc);
      setResults(prev => ({ ...prev, [ref]: { status: 'done', data: res.data } }));
    } catch (err) {
      setResults(prev => ({ ...prev, [ref]: { status: 'error', error: err.message } }));
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-hilton-offwhite font-sans flex flex-col items-center py-12 px-6">
      {/* Header Area */}
      <div className="text-center mb-10">
        <h1 className="text-6xl font-bold text-hilton-blue tracking-tight mb-3">Hilton Web QA Validator</h1>
        <p className="text-hilton-blue/70 text-xl font-medium tracking-wide">Automated Digital Analytics Assurance</p>
      </div>

      {/* Main UI Card */}
      <div className="max-w-4xl w-full bg-white rounded-xl shadow-xl p-10 space-y-12">
        
        {/* Step 1: Load Spec */}
        <div className="space-y-4">
          <div className="flex items-center space-x-4">
            <span className="bg-hilton-blue text-white w-10 h-10 rounded flex items-center justify-center font-bold text-xl">1</span>
            <h2 className="text-2xl font-bold text-gray-800">Load Spec (CSV)</h2>
          </div>
          
          <div 
            className={`relative border-2 border-dashed rounded-lg transition-all duration-300 ${isDragging ? 'border-hilton-blue bg-hilton-blue/5 shadow-inner' : 'border-gray-300 bg-gray-50'}`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
          >
            <label className="flex flex-col items-center justify-center py-12 cursor-pointer">
              <span className={`font-medium transition-colors ${isDragging ? 'text-hilton-blue' : 'text-gray-600'}`}>
                {loading ? 'Processing...' : file ? `Selected: ${file.name}` : 'Choose QA Spec file or Drop here'}
              </span>
              <input type="file" className="hidden" accept=".csv" onChange={handleFileUpload} />
            </label>
          </div>
        </div>

        {/* Step 2: Select Targets & Order */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <span className={`w-10 h-10 rounded flex items-center justify-center font-bold transition-colors ${testCases.length > 0 ? 'bg-hilton-blue text-white' : 'bg-gray-400 text-white'}`}>
                {selectedRefs.length > 0 ? <CheckCircle className="w-6 h-6" /> : <span className="text-xl">2</span>}
              </span>
              <h2 className={`text-2xl font-bold transition-colors ${testCases.length > 0 ? 'text-gray-800' : 'text-gray-400'}`}>
                Select & Order Cases
              </h2>
            </div>
            
            {testCases.length > 0 && (
              <div className="space-x-6">
                <button 
                  onClick={() => setSelectedRefs(testCases.map(tc => tc.ref))}
                  className="text-hilton-blue text-sm font-bold uppercase hover:underline"
                >
                  Select All
                </button>
                <button 
                  onClick={() => setSelectedRefs([])}
                  className="text-gray-400 text-sm font-bold uppercase hover:underline"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
          
          <div className="border border-gray-200 rounded-lg overflow-hidden bg-gray-50/50">
            <div className="max-h-[320px] overflow-y-auto divide-y divide-gray-100">
              {testCases.length === 0 ? (
                <div className="py-12 text-center text-gray-400 italic">
                  Awaiting CSV upload to load test cases...
                </div>
              ) : (
                testCases.map(tc => {
                  const isSelected = selectedRefs.includes(tc.ref);
                  const order = selectedRefs.indexOf(tc.ref) + 1;
                  
                  return (
                    <div 
                      key={tc.ref}
                      onClick={() => toggleRef(tc.ref)}
                      className={`flex items-center p-4 cursor-pointer transition-all hover:bg-white ${isSelected ? 'bg-hilton-blue/5' : ''}`}
                    >
                      <div className={`w-6 h-6 rounded border-2 flex items-center justify-center mr-4 transition-colors ${isSelected ? 'bg-hilton-blue border-hilton-blue text-white' : 'border-gray-300 bg-white'}`}>
                        {isSelected && <CheckCircle className="w-4 h-4" />}
                      </div>
                      <div className="flex-grow">
                        <div className="flex items-center space-x-3">
                          <span className={`font-mono text-sm font-bold ${isSelected ? 'text-hilton-blue' : 'text-gray-400'}`}>REF {tc.ref}</span>
                          <span className={`text-base font-medium ${isSelected ? 'text-gray-900' : 'text-gray-600'}`}>{tc.requirement}</span>
                        </div>
                      </div>
                      {isSelected && (
                        <div className="bg-hilton-blue text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
                          {order}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
          {selectedRefs.length > 0 && (
            <p className="text-xs text-hilton-blue font-bold uppercase tracking-wider">
              Queue: {selectedRefs.join(' → ')}
            </p>
          )}
        </div>

        {/* Action Button */}
        <div className="flex justify-center pt-8">
          <button 
            onClick={runTests}
            disabled={isRunning || selectedRefs.length === 0}
            className="bg-hilton-blue text-white px-16 py-4 rounded-md font-bold text-lg uppercase tracking-widest shadow-lg hover:bg-[#00254D] transition-all disabled:opacity-50"
          >
            {isRunning ? 'Validating...' : 'RUN VALIDATION'}
          </button>
        </div>
      </div>

      {/* Results View (Audit Log) */}
      {(isRunning || Object.keys(results).length > 0) && (
        <div className="max-w-6xl w-full mt-16 space-y-12 pb-32">
          <div className="text-center">
            <h2 className="text-4xl font-serif text-hilton-blue mb-2">Validation Audit Log</h2>
            <p className="text-gray-500 text-base">Deep inspection of Digital Analytics parameters vs. Requirement Specification</p>
          </div>

          {testCases.filter(tc => selectedRefs.includes(tc.ref)).map(tc => {
            const res = results[tc.ref];
            const isDone = res?.status === 'done';
            const isError = res?.status === 'error';
            const isPass = isDone && res.data.pass;
            
            return (
              <div key={tc.ref} className={`bg-white shadow-lg border-l-8 rounded-r-lg overflow-hidden transition-all ${isPass ? 'border-green-600' : isError || (isDone && !isPass) ? 'border-red-600' : 'border-gray-300'}`}>
                
                {/* Header: Title & Status */}
                <div className="bg-gray-50 p-6 border-b flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-3">
                      <span className="text-hilton-blue font-black text-2xl tracking-tighter">REF {tc.ref}</span>
                      <h3 className="text-xl font-bold text-gray-800">{tc.requirement}</h3>
                    </div>
                    <p className="text-base text-gray-500 max-w-2xl">{tc.description}</p>
                  </div>
                  
                  {isDone && (
                    <div className={`flex flex-col items-end space-y-3`}>
                      <div className="flex items-center space-x-4">
                        {!isPass && (
                          <button 
                            onClick={() => runSingleTest(tc.ref)}
                            disabled={isRunning}
                            className="flex items-center px-4 py-2 bg-hilton-blue text-white rounded text-xs font-bold uppercase tracking-widest hover:bg-[#00254D] transition-all disabled:opacity-50"
                          >
                            <Play className="w-3.5 h-3.5 mr-2" />
                            Verify Again
                          </button>
                        )}
                        <span className={`px-6 py-2 rounded-full text-base font-black uppercase tracking-widest ${
                          isPass ? 'bg-green-100 text-green-700 border border-green-200' : 
                          isError || (isDone && !isPass) ? 'bg-red-100 text-red-700 border border-red-200' :
                          res?.status === 'running' ? 'bg-blue-100 text-blue-700 border border-blue-200 animate-pulse' :
                          res?.status === 'cooling' ? 'bg-yellow-100 text-yellow-700 border border-yellow-200 animate-pulse' :
                          'bg-gray-100 text-gray-500 border border-gray-200'
                        }`}>
                          {isPass ? 'Success: 100% Match' : 
                           isError || (isDone && !isPass) ? 'Failure: Mismatch Detected' :
                           res?.status === 'running' ? 'Executing Test...' :
                           res?.status === 'cooling' ? 'Cooling Down (12s)' :
                           'Awaiting Queue...'}
                        </span>
                      </div>
                      {isDone && !isPass && res.data.diffs && (
                        <span className="text-[12px] font-bold text-red-500 uppercase tracking-tighter">
                          {res.data.diffs.filter(d => !d.match).length} Critical Errors found
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Body Content */}
                <div className="p-8 space-y-10">
                  
                  {/* Row 1: Context & Trigger */}
                  <div className="grid grid-cols-2 gap-12">
                     <div className="space-y-4">
                        <div className="flex items-center text-hilton-blue">
                           <Play className="w-5 h-5 mr-2" />
                           <h4 className="text-sm font-black uppercase tracking-widest">Trigger Condition</h4>
                        </div>
                        <div className="bg-hilton-offwhite/30 p-4 border rounded font-medium text-base text-gray-700 leading-relaxed italic">
                           {tc.eventType === 'PAGEVIEW' 
                             ? 'Triggered automatically on page load stabilization (Wait 15s)' 
                             : `Triggered via element interaction: [${tc.cssClass || 'Default Link'}] ${tc.name ? `containing text "${tc.name}"` : ''}`}
                        </div>
                     </div>

                     <div className="space-y-4">
                        <div className="flex items-center text-hilton-blue">
                           <Code className="w-5 h-5 mr-2" />
                           <h4 className="text-sm font-black uppercase tracking-widest">Implementation Code</h4>
                        </div>
                        <div className="relative group">
                          <pre className="bg-[#2d2d2d] text-blue-300 p-4 rounded text-[13px] font-mono leading-relaxed border border-black/20 shadow-inner overflow-x-auto whitespace-pre-wrap">
                            {tc.notes || '// No custom implementation code provided'}
                          </pre>
                          <div className="absolute top-2 right-2 opacity-30 group-hover:opacity-100 transition-opacity">
                             <div className="text-[11px] bg-black/50 text-white px-2 py-0.5 rounded">JAVASCRIPT</div>
                          </div>
                        </div>
                     </div>
                  </div>

                  {/* Row 2: Deep Data Comparison */}
                  <div className="space-y-4 pt-4 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center text-hilton-blue">
                         <Database className="w-5 h-5 mr-2" />
                         <h4 className="text-sm font-black uppercase tracking-widest">Data Object Validation</h4>
                      </div>
                      <div className="text-[12px] text-gray-400 font-bold uppercase space-x-4">
                         <span className="inline-flex items-center"><span className="w-2.5 h-2.5 bg-green-500 rounded-full mr-1.5"></span>Match</span>
                         <span className="inline-flex items-center"><span className="w-2.5 h-2.5 bg-red-500 rounded-full mr-1.5"></span>Mismatch</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-8 h-[500px]">
                      {/* Left: Expected */}
                      <div className="flex flex-col border border-gray-100 rounded-lg overflow-hidden shadow-sm">
                        <div className="bg-gray-800 text-gray-400 px-4 py-2 text-[12px] font-bold tracking-widest uppercase border-b border-gray-700 font-sans">Spec Definition</div>
                         <div className="flex-1 overflow-auto bg-[#0d1117] p-6 text-[15px] font-mono leading-relaxed custom-scrollbar text-gray-300">
                            <HighlightedJson 
                              data={tc.expected} 
                              diffs={res?.data?.diffs} 
                              mode="expected"
                            />
                         </div>
                      </div>

                      {/* Right: Actual with Highlighting */}
                      <div className="flex flex-col border border-gray-100 rounded-lg overflow-hidden shadow-sm">
                        <div className="bg-gray-800 text-gray-400 px-4 py-2 text-[12px] font-bold tracking-widest uppercase border-b border-gray-700 font-sans">Live Engine Capture</div>
                         <div className="flex-1 overflow-auto bg-[#0d1117] p-6 text-[15px] font-mono leading-relaxed custom-scrollbar">
                            {isDone ? (
                              res.data.actual ? (
                                <HighlightedJson 
                                  data={res.data.actual} 
                                  diffs={res?.data?.diffs} 
                                  mode="actual"
                                />
                              ) : <div className="text-gray-500 italic">No data captured during window</div>
                            ) : res?.status === 'running' ? (
                               <div className="flex flex-col items-center justify-center h-full space-y-4 text-hilton-blue/40 animate-pulse font-sans">
                                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-hilton-blue"></div>
                                  <span className="text-[10px] font-black uppercase">Interception Engine Active...</span>
                               </div>
                            ) : isError ? (
                               <div className="p-4 text-red-300 bg-red-950/20 border border-red-900/30 rounded flex items-center font-sans">
                                  <XCircle className="w-5 h-5 mr-3 flex-shrink-0" />
                                  <span className="text-xs italic">{res.error}</span>
                               </div>
                            ) : (
                              <div className="flex items-center justify-center h-full text-gray-600 italic font-sans">Awaiting Execution</div>
                            )}
                         </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <footer className="mt-auto py-12 text-center text-[10px] tracking-widest text-hilton-blue/40 uppercase font-bold">
        2026 @ Hilton Digital Analytics APAC | CONFIDENTIAL ENTERPRISE TOOL
      </footer>
    </div>
  );
};

export default App;
