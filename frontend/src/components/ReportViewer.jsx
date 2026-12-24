import { Children, Fragment } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import ChartVisualizations from './ChartVisualizations'
import ClaimVerificationPanel from './ClaimVerificationPanel'
import { applyTheme, getTheme } from '../lib/theme'
import { IconDownload, IconCopy, IconFile, IconPlus, IconRefresh, IconAlert } from './Icons'

function ReportViewer({ report, query, onNewResearch, onCopy, onRetry, error, chartData = null, verification = null }) {

    const handleExportPDF = async () => {
        const element = document.getElementById('report-content-export');
        if (!element) return;

        // Add a class temporarily to force light mode for the PDF
        const prevTheme = getTheme();
        if (prevTheme === 'dark') applyTheme('light', false); // charts are bitmaps: render them for white paper
        element.classList.add('pdf-mode');

        try {
            // Wait a small tick for CSS to apply
            await new Promise(resolve => setTimeout(resolve, 500));

            const canvas = await html2canvas(element, {
                scale: 1, // Reduced to 1 to prevent huge canvas failure
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false, // Turn off logging
                allowTaint: true
            });

            if (canvas.width === 0 || canvas.height === 0) {
                console.error("Canvas is empty.");
                return;
            }

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            if (imgData === 'data:,') {
                console.error("Canvas export failed (corrupt data URI).");
                return;
            }

            // Create PDF (letter size: 8.5 x 11 inches)
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'in',
                format: 'letter'
            });

            const pageHeight = pdf.internal.pageSize.getHeight();
            const pageWidth = pdf.internal.pageSize.getWidth();
            const margin = 0.5;

            const pdfImgWidth = pageWidth - (margin * 2);
            const pdfImgHeight = (canvas.height * pdfImgWidth) / canvas.width;

            let heightLeft = pdfImgHeight;
            let position = margin;

            // First page
            pdf.addImage(imgData, 'JPEG', margin, position, pdfImgWidth, pdfImgHeight);
            heightLeft -= (pageHeight - margin * 2);

            // Additional pages if needed
            while (heightLeft > 0) {
                position -= (pageHeight - margin * 2);
                pdf.addPage();
                pdf.addImage(imgData, 'JPEG', margin, position, pdfImgWidth, pdfImgHeight);
                heightLeft -= (pageHeight - margin * 2);
            }

            const filename = typeof query === 'string' && query.trim() !== ''
                ? `${query.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_report.pdf`
                : 'research_report.pdf';

            pdf.save(filename);

        } catch (error) {
            console.error("PDF Export failed:", error);
            alert("Sorry, an error occurred while exporting the PDF.");
        } finally {
            // Remove the light mode class after export
            element.classList.remove('pdf-mode');
            if (prevTheme === 'dark') applyTheme('dark', false);
        }
    };

    const handleExportMarkdown = () => {
        const blob = new Blob([report], { type: 'text/markdown;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        const base = typeof query === 'string' && query.trim()
            ? query.replace(/[^a-z0-9]/gi, '_').toLowerCase().slice(0, 60)
            : 'research'
        a.href = url
        a.download = `${base}_report.md`
        a.click()
        URL.revokeObjectURL(url)
    }

    // Mark plain-text citations like [1] or [2, 3] with the highlighter.
    const mark = (children) =>
        Children.map(children, (child) => {
            if (typeof child !== 'string') return child
            return child.split(/(\s*\[\d+(?:\s*,\s*\d+)*\])/g).map((part, i) =>
                /^\s*\[\d+(?:\s*,\s*\d+)*\]$/.test(part)
                    ? (
                        <Fragment key={i}>
                            {'\u2060'}
                            <mark className="cite" style={{ '--i': Math.min(i, 12) }}>{part.trim().slice(1, -1)}</mark>
                        </Fragment>
                    )
                    : part
            )
        })

    const components = {
        p: ({ node, children, ...props }) => <p {...props}>{mark(children)}</p>,
        li: ({ node, children, ...props }) => <li {...props}>{mark(children)}</li>,
        td: ({ node, children, ...props }) => <td {...props}>{mark(children)}</td>,
        a: ({ node, children, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer">{children}</a>
        ),
    }

    return (
        <article className="report">
            {error && (
                <div className="notice-error" role="alert">
                    <IconAlert width={18} height={18} />
                    <div>
                        <strong>That retry did not finish.</strong>
                        <p>{error}</p>
                    </div>
                </div>
            )}
            <header className="report-head">
                <h1>{query}</h1>
                <div className="report-actions">
                    {onRetry && (
                        <button className="btn-quiet" onClick={onRetry} id="retry-research-btn">
                            <IconRefresh /><span>Retry research</span>
                        </button>
                    )}
                    <button className="btn-quiet" onClick={handleExportPDF} id="export-pdf-btn">
                        <IconDownload /><span>PDF</span>
                    </button>
                    <button className="btn-quiet" onClick={handleExportMarkdown} id="export-md-btn">
                        <IconFile /><span>Markdown</span>
                    </button>
                    <button className="btn-quiet" onClick={onCopy} id="copy-report-btn">
                        <IconCopy /><span>Copy</span>
                    </button>
                    <button className="btn-quiet" onClick={onNewResearch} id="new-research-btn">
                        <IconPlus /><span>New research</span>
                    </button>
                </div>
            </header>

            <div className="report-sheet" id="report-content-export">
                <div className="markdown-body">
                    {report ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                            {report}
                        </ReactMarkdown>
                    ) : (
                        <p className="report-empty">This run saved no report text.</p>
                    )}
                </div>
                {chartData && <ChartVisualizations data={chartData} />}
                <ClaimVerificationPanel verification={verification} />
            </div>
        </article>
    )
}

export default ReportViewer
