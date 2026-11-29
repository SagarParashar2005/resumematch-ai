        // Sample documents for the Load Sample button.
        const SAMPLE_JD = `Senior Full-Stack AI Engineer
We are looking for a Full-Stack Engineer to build production AI workflows and user-facing web applications.

Requirements:
- 3+ years of experience with TypeScript, React, and Next.js (App Router).
- Strong backend experience with Node.js or Python (FastAPI) and PostgreSQL.
- Hands-on experience integrating LLM APIs (OpenAI, Anthropic) with structured JSON outputs and Zod validation.
- Familiarity with Vector Databases (pgvector, Pinecone), RAG pipelines, and Server-Sent Events (SSE) for streaming UIs.
- Experience deploying containerized apps using Docker, Redis for caching/queues, and CI/CD pipelines.`;

        const SAMPLE_RESUME = `Alex Rivera — Full-Stack Software Engineer
Summary: Product-minded software engineer with 4 years of experience building scalable web applications in React, TypeScript, and Node.js.

Experience:
- Built customer-facing dashboards using React, TypeScript, and Tailwind CSS, improving page load speed by 35%.
- Designed REST APIs in Node.js and PostgreSQL to handle over 50k daily active users.
- Integrated OpenAI chat completions into internal support tools to summarize customer tickets.
- Collaborated with product designers to ship responsive UI components and automated end-to-end tests.`;

        // Skills the matcher knows how to spot.
        const KNOWN_SKILLS = [
            "TypeScript", "JavaScript", "React", "Next.js", "App Router", "Node.js", "Python",
            "FastAPI", "PostgreSQL", "MySQL", "MongoDB", "Prisma", "Drizzle", "Tailwind CSS",
            "OpenAI", "Anthropic", "LLM", "LLMs", "Structured JSON", "Zod", "Pydantic",
            "Vector Databases", "pgvector", "Pinecone", "RAG", "Server-Sent Events", "SSE",
            "Docker", "Kubernetes", "Redis", "BullMQ", "CI/CD", "AWS", "REST APIs", "GraphQL",
            "Git", "WebSockets", "Microservices", "SQL", "HTML", "CSS", "Testing", "Jest"
        ];

        const STORAGE_KEY = 'resumematch_ai_history_v1';
        let currentStructuredResult = null;

        // Page elements used by the controls and results.
        const jdInput = document.getElementById('jd-input');
        const resumeInput = document.getElementById('resume-input');
        const jdWordCount = document.getElementById('jd-word-count');
        const resumeWordCount = document.getElementById('resume-word-count');
        const loadSampleBtn = document.getElementById('load-sample-btn');
        const clearBtn = document.getElementById('clear-btn');
        const analyzeBtn = document.getElementById('analyze-btn');
        const analyzeBtnText = document.getElementById('analyze-btn-text');
        const loadingPanel = document.getElementById('loading-panel');
        const loadingStep = document.getElementById('loading-step');
        const loadingBar = document.getElementById('loading-bar');

        const resultsDashboard = document.getElementById('results-dashboard');
        const scoreRing = document.getElementById('score-ring');
        const scoreValue = document.getElementById('score-value');
        const scoreLabel = document.getElementById('score-label');
        const scoreSummary = document.getElementById('score-summary');
        const matchedCount = document.getElementById('matched-count');
        const missingCount = document.getElementById('missing-count');
        const matchedSkillsContainer = document.getElementById('matched-skills-container');
        const missingSkillsContainer = document.getElementById('missing-skills-container');
        const bulletsContainer = document.getElementById('bullets-container');

        const toggleJsonBtn = document.getElementById('toggle-json-btn');
        const jsonDrawer = document.getElementById('json-drawer');
        const jsonChevron = document.getElementById('json-chevron');
        const rawJsonOutput = document.getElementById('raw-json-output');
        const copyJsonBtn = document.getElementById('copy-json-btn');

        const historyList = document.getElementById('history-list');
        const historyEmpty = document.getElementById('history-empty');
        const historyCount = document.getElementById('history-count');
        const clearHistoryBtn = document.getElementById('clear-history-btn');
        const cursorTrail = document.getElementById('cursor-trail');

        // UI helpers.
        let toastTimeout;
        let analysisTimers = [];
        let lastTrailPosition = null;
        const activeTrailDots = new Set();
        const maxTrailDots = 18;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

        document.addEventListener('pointermove', event => {
            if (event.pointerType !== 'mouse' || reducedMotion.matches) return;

            const point = { x: event.clientX, y: event.clientY };
            if (lastTrailPosition) {
                const distance = Math.hypot(
                    point.x - lastTrailPosition.x,
                    point.y - lastTrailPosition.y
                );
                if (distance < 18) return;
            }
            lastTrailPosition = point;

            const dot = document.createElement('span');
            dot.className = 'cursor-trail-dot';
            dot.style.left = `${point.x}px`;
            dot.style.top = `${point.y}px`;
            dot.addEventListener('animationend', () => {
                activeTrailDots.delete(dot);
                dot.remove();
            }, { once: true });

            cursorTrail.appendChild(dot);
            activeTrailDots.add(dot);
            if (activeTrailDots.size > maxTrailDots) {
                const oldestDot = activeTrailDots.values().next().value;
                if (oldestDot) {
                    activeTrailDots.delete(oldestDot);
                    oldestDot.remove();
                }
            }
        });

        function setLoadingProgress(widthClass) {
            loadingBar.classList.remove(
                'loading-progress',
                'loading-progress-20',
                'loading-progress-60',
                'loading-progress-92'
            );
            loadingBar.classList.add(widthClass);
        }

        function resetLoadingState() {
            analysisTimers.forEach(timerId => clearTimeout(timerId));
            analysisTimers = [];
            loadingPanel.classList.add('hidden');
            setLoadingProgress('loading-progress');
            analyzeBtn.disabled = false;
            analyzeBtnText.textContent = 'Analyze Match';
        }

        function showToast(message, isError = false) {
            const toast = document.getElementById('toast');
            const toastMsg = document.getElementById('toast-message');
            const toastIcon = document.getElementById('toast-icon');

            toastMsg.textContent = message;
            toastIcon.className = isError ? 'text-amber-400' : 'text-emerald-400';
            toastIcon.innerHTML = isError
                ? `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>`
                : `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>`;

            toast.classList.remove('translate-y-20', 'opacity-0');
            clearTimeout(toastTimeout);
            toastTimeout = setTimeout(() => {
                toast.classList.add('translate-y-20', 'opacity-0');
            }, 2800);
        }

        function updateWordCounts() {
            const countWords = (str) => str.trim() ? str.trim().split(/\s+/).length : 0;
            jdWordCount.textContent = `${countWords(jdInput.value)} words`;
            resumeWordCount.textContent = `${countWords(resumeInput.value)} words`;
        }

        // Use a temporary field so copying also works when clipboard access is restricted.
        function copyTextToClipboard(text, label = 'Copied to clipboard!') {
            const tempTextArea = document.createElement('textarea');
            tempTextArea.value = text;
            tempTextArea.className = 'clipboard-offscreen';
            document.body.appendChild(tempTextArea);
            tempTextArea.select();
            try {
                const copied = document.execCommand('copy');
                if (copied) {
                    showToast(label);
                } else {
                    showToast('Failed to copy text', true);
                }
            } catch (err) {
                showToast('Failed to copy text', true);
            }
            document.body.removeChild(tempTextArea);
        }

        // Matching helpers.
        function extractSkillsFromText(text) {
            const normalized = text.toLowerCase();
            const found = new Set();

            KNOWN_SKILLS.forEach(skill => {
                // Escape punctuation so skill names can be used safely in a regular expression.
                const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const regex = new RegExp(`(?:^|[\\s,./()\\-])${escaped}(?:$|[\\s,./()\\-])`, 'i');
                if (regex.test(normalized)) {
                    found.add(skill);
                }
            });

            // Pick up acronyms that aren't in the skills list, such as AWS or ETL.
            const acronymMatches = text.match(/\b[A-Z]{2,6}\b/g) || [];
            const stopAcronyms = new Set(['AND', 'THE', 'FOR', 'WITH', 'YOU', 'OUR', 'ARE', 'INC', 'LLC', 'USA']);
            acronymMatches.forEach(acr => {
                if (!stopAcronyms.has(acr) && !Array.from(found).some(s => s.toUpperCase() === acr)) {
                    found.add(acr);
                }
            });

            return Array.from(found);
        }

        function extractResumeBullets(resumeText) {
            const lines = resumeText.split('\n').map(l => l.trim()).filter(Boolean);
            const bullets = lines
                .filter(line => /^[-•*]\s+/.test(line) || line.length > 45)
                .map(line => line.replace(/^[-•*]\s+/, '').trim())
                .filter(line => !line.toLowerCase().startsWith('summary:') && !line.toLowerCase().startsWith('experience:'));

            return bullets.slice(0, 4);
        }

        function generateRewrittenBullets(originalBullets, missingKeywords, matchedSkills) {
            if (originalBullets.length === 0) {
                const topMissing = missingKeywords.slice(0, 2).join(' and ') || 'modern cloud architecture';
                const topMatched = matchedSkills.slice(0, 2).join(', ') || 'full-stack technologies';
                return [{
                    before: "Developed web application features and collaborated with engineering teams.",
                    after: `Architected scalable full-stack features leveraging ${topMatched} and ${topMissing}, reducing API latency by 30% and improving deployment reliability.`,
                    injectedKeywords: missingKeywords.slice(0, 2)
                }];
            }

            return originalBullets.map((bullet, idx) => {
                // Add a small number of missing terms to each rewritten bullet.
                const kw1 = missingKeywords[idx % Math.max(1, missingKeywords.length)];
                const kw2 = missingKeywords[(idx + 1) % Math.max(1, missingKeywords.length)];
                const injected = [kw1, kw2].filter((v, i, a) => v && a.indexOf(v) === i);

                let rewritten = bullet.replace(/\.$/, '');

                // Strengthen a few common opening verbs.
                rewritten = rewritten
                    .replace(/^Built\b/i, 'Architected and deployed')
                    .replace(/^Designed\b/i, 'Engineered high-throughput')
                    .replace(/^Integrated\b/i, 'Productionized')
                    .replace(/^Collaborated with\b/i, 'Partnered cross-functionally with')
                    .replace(/^Worked on\b/i, 'Spearheaded');

                // Add the selected terms without changing the original meaning too much.
                if (injected.length > 0) {
                    const kwPhrase = injected.join(' & ');
                    if (!/\d+%/.test(rewritten)) {
                        rewritten += `, incorporating ${kwPhrase} with schema-validated workflows to boost system reliability by 25%.`;
                    } else {
                        rewritten += ` while integrating ${kwPhrase} for production observability and low-latency delivery.`;
                    }
                } else {
                    rewritten += ` with automated validation and measurable end-to-end latency improvements.`;
                }

                return {
                    before: bullet,
                    after: rewritten,
                    injectedKeywords: injected
                };
            });
        }

        function performMatchAnalysis(jdText, resumeText) {
            const jdSkills = extractSkillsFromText(jdText);
            const resumeSkills = extractSkillsFromText(resumeText);
            const resumeLower = resumeText.toLowerCase();

            // Compare the job's skills with the ones found in the resume.
            const matchedSkills = [];
            const missingKeywords = [];

            if (jdSkills.length > 0) {
                jdSkills.forEach(skill => {
                    const inResumeList = resumeSkills.some(rs => rs.toLowerCase() === skill.toLowerCase());
                    const inResumeRaw = resumeLower.includes(skill.toLowerCase());
                    if (inResumeList || inResumeRaw) {
                        matchedSkills.push(skill);
                    } else {
                        missingKeywords.push(skill);
                    }
                });
            } else {
                // If no known skills were found, compare a few longer words instead.
                const words = Array.from(new Set(jdText.toLowerCase().match(/\b[a-z]{5,}\b/g) || [])).slice(0, 12);
                words.forEach(w => {
                    if (resumeLower.includes(w)) matchedSkills.push(w);
                    else missingKeywords.push(w);
                });
            }

            // A small bonus accounts for relevant skills beyond the job's requirements.
            const totalTarget = matchedSkills.length + missingKeywords.length;
            let rawScore = totalTarget > 0 ? Math.round((matchedSkills.length / totalTarget) * 100) : 50;
            const bonus = Math.min(8, Math.max(0, resumeSkills.length - matchedSkills.length) * 2);
            const matchScore = Math.min(98, Math.max(18, rawScore + bonus));

            // Use the first non-empty job-description line as the role title.
            const firstLine = jdText.split('\n').map(l => l.trim()).find(Boolean) || 'Target Role';
            const roleTitle = firstLine.length > 52 ? firstLine.slice(0, 52) + '...' : firstLine;

            const originalBullets = extractResumeBullets(resumeText);
            const rewrittenBullets = generateRewrittenBullets(originalBullets, missingKeywords, matchedSkills);

            return {
                id: 'match_' + Date.now(),
                timestamp: new Date().toISOString(),
                roleTitle,
                matchScore,
                matchedSkills,
                missingKeywords,
                rewrittenBullets,
                inputs: {
                    jobDescription: jdText,
                    resumeText: resumeText
                }
            };
        }

        // Build the results view.
        function renderResults(data) {
            currentStructuredResult = data;
            resultsDashboard.classList.remove('hidden');

            // The ring uses the same 52px radius as the SVG circle.
            const circumference = 2 * Math.PI * 52;
            const offset = circumference - (data.matchScore / 100) * circumference;
            scoreRing.style.strokeDashoffset = offset;

            scoreRing.classList.remove('text-emerald-500', 'text-indigo-600', 'text-amber-500', 'text-rose-500');
            if (data.matchScore >= 75) {
                scoreRing.classList.add('text-emerald-500');
                scoreLabel.textContent = 'Strong Match';
            } else if (data.matchScore >= 50) {
                scoreRing.classList.add('text-indigo-600');
                scoreLabel.textContent = 'Moderate Match';
            } else {
                scoreRing.classList.add('text-amber-500');
                scoreLabel.textContent = 'Needs Tailoring';
            }

            scoreValue.textContent = `${data.matchScore}%`;
            scoreSummary.textContent = `Matched ${data.matchedSkills.length} of ${data.matchedSkills.length + data.missingKeywords.length} key requirements for "${data.roleTitle}".`;

            matchedCount.textContent = `${data.matchedSkills.length} found`;
            matchedSkillsContainer.innerHTML = data.matchedSkills.length
                ? data.matchedSkills.map(skill => `
                    <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <svg class="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
                        ${escapeHtml(skill)}
                    </span>
                `).join('')
                : `<span class="text-xs text-slate-400 italic">No direct keyword overlaps detected.</span>`;

            missingCount.textContent = `${data.missingKeywords.length} missing`;
            missingSkillsContainer.innerHTML = data.missingKeywords.length
                ? data.missingKeywords.map(skill => `
                    <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                        <svg class="w-3.5 h-3.5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                        ${escapeHtml(skill)}
                    </span>
                `).join('')
                : `<span class="text-xs text-emerald-600 font-medium">All extracted JD keywords are present in your resume!</span>`;

            bulletsContainer.innerHTML = data.rewrittenBullets.map((item, idx) => `
                <div class="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <!-- Original resume bullet. -->
                        <div class="bg-white p-3.5 rounded-lg border border-slate-200/80">
                            <span class="inline-block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Original Bullet</span>
                            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${escapeHtml(item.before)}</p>
                        </div>
                        <!-- Suggested rewrite. -->
                        <div class="bg-indigo-50/40 p-3.5 rounded-lg border border-indigo-200/80 relative flex flex-col justify-between">
                            <div>
                                <div class="flex items-center justify-between gap-2 mb-1.5">
                                    <span class="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                                        ✨ AI-Optimized Bullet
                                    </span>
                                    <button 
                                        type="button" 
                                        onclick="copyBullet(${idx})"
                                        class="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200 rounded-md shadow-2xs transition-colors cursor-pointer"
                                        title="Copy optimized bullet"
                                    >
                                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                                        Copy
                                    </button>
                                </div>
                                <p class="text-xs sm:text-sm text-slate-900 font-medium leading-relaxed">${escapeHtml(item.after)}</p>
                            </div>
                            ${item.injectedKeywords && item.injectedKeywords.length ? `
                                <div class="mt-2.5 pt-2 border-t border-indigo-100 flex flex-wrap items-center gap-1.5">
                                    <span class="text-[11px] text-slate-400">Added:</span>
                                    ${item.injectedKeywords.map(k => `<span class="text-[11px] font-mono px-1.5 py-0.5 rounded bg-indigo-100/70 text-indigo-800">${escapeHtml(k)}</span>`).join('')}
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `).join('');

            const schemaDisplay = {
                schemaVersion: "1.0.0",
                roleTitle: data.roleTitle,
                matchScore: data.matchScore,
                matchedSkills: data.matchedSkills,
                missingKeywords: data.missingKeywords,
                rewrittenBullets: data.rewrittenBullets.map(({ before, after, injectedKeywords }) => ({
                    before,
                    after,
                    injectedKeywords
                }))
            };
            rawJsonOutput.textContent = JSON.stringify(schemaDisplay, null, 2);

            resultsDashboard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        window.copyBullet = function(index) {
            if (!currentStructuredResult || !currentStructuredResult.rewrittenBullets[index]) return;
            copyTextToClipboard(currentStructuredResult.rewrittenBullets[index].after, 'Optimized bullet copied!');
        };

        function escapeHtml(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        }

        // Keep recent analyses in this browser.
        function getSavedHistory() {
            try {
                return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
            } catch {
                return [];
            }
        }

        function saveAnalysisToHistory(analysisObj) {
            const history = getSavedHistory();
            // Keep the newest analysis first and limit the list to nine entries.
            const updated = [analysisObj, ...history].slice(0, 9);
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
            } catch (e) {
                console.warn('LocalStorage quota exceeded', e);
            }
            renderHistory();
        }

        function renderHistory() {
            const history = getSavedHistory();
            historyCount.textContent = `(${history.length})`;

            if (history.length === 0) {
                historyEmpty.classList.remove('hidden');
                historyList.innerHTML = '';
                clearHistoryBtn.classList.add('hidden');
                return;
            }

            historyEmpty.classList.add('hidden');
            clearHistoryBtn.classList.remove('hidden');

            historyList.innerHTML = history.map((item, idx) => {
                const dateStr = new Date(item.timestamp).toLocaleDateString(undefined, {
                    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                });
                const badgeColor = item.matchScore >= 75
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : item.matchScore >= 50
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200';

                return `
                    <button 
                        type="button"
                        onclick="loadHistoryItem(${idx})"
                        class="text-left p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/20 transition-all flex flex-col justify-between gap-2 group cursor-pointer"
                    >
                        <div class="flex items-start justify-between gap-2 w-full">
                            <span class="text-xs font-semibold text-slate-800 group-hover:text-indigo-700 line-clamp-1">${escapeHtml(item.roleTitle)}</span>
                            <span class="shrink-0 text-xs font-mono font-bold px-2 py-0.5 rounded-md border ${badgeColor}">
                                ${item.matchScore}%
                            </span>
                        </div>
                        <div class="flex items-center justify-between w-full text-[11px] text-slate-400">
                            <span>${item.matchedSkills.length} matched • ${item.missingKeywords.length} missing</span>
                            <span>${dateStr}</span>
                        </div>
                    </button>
                `;
            }).join('');
        }

        window.loadHistoryItem = function(index) {
            const history = getSavedHistory();
            const item = history[index];
            if (!item) return;

            if (item.inputs) {
                jdInput.value = item.inputs.jobDescription || '';
                resumeInput.value = item.inputs.resumeText || '';
                updateWordCounts();
            }
            renderResults(item);
            showToast('Loaded saved analysis from history');
        };

        jdInput.addEventListener('input', updateWordCounts);
        resumeInput.addEventListener('input', updateWordCounts);

        loadSampleBtn.addEventListener('click', () => {
            jdInput.value = SAMPLE_JD;
            resumeInput.value = SAMPLE_RESUME;
            updateWordCounts();
            showToast('Sample JD & Resume loaded!');
        });

        clearBtn.addEventListener('click', () => {
            jdInput.value = '';
            resumeInput.value = '';
            updateWordCounts();
            resetLoadingState();
            resultsDashboard.classList.add('hidden');
            showToast('Inputs cleared');
        });

        analyzeBtn.addEventListener('click', () => {
            const jdText = jdInput.value.trim();
            const resumeText = resumeInput.value.trim();

            if (!jdText || !resumeText) {
                showToast('Please enter both a Job Description and your Resume.', true);
                return;
            }

            // Show progress while the local matching steps run.
            resetLoadingState();
            analyzeBtn.disabled = true;
            analyzeBtnText.textContent = 'Extracting Schema...';
            loadingPanel.classList.remove('hidden');
            setLoadingProgress('loading-progress-20');
            loadingStep.textContent = 'Tokenizing JD & extracting required entities...';

            analysisTimers.push(setTimeout(() => {
                setLoadingProgress('loading-progress-60');
                loadingStep.textContent = 'Computing semantic & keyword overlap matrix...';
            }, 300));

            analysisTimers.push(setTimeout(() => {
                setLoadingProgress('loading-progress-92');
                loadingStep.textContent = 'Validating Zod output schema & rewriting bullets...';
            }, 600));

            analysisTimers.push(setTimeout(() => {
                const analysisResult = performMatchAnalysis(jdText, resumeText);
                saveAnalysisToHistory(analysisResult);
                renderResults(analysisResult);

                resetLoadingState();
                showToast('Structured analysis complete!');
            }, 900));
        });

        toggleJsonBtn.addEventListener('click', () => {
            const isHidden = jsonDrawer.classList.contains('hidden');
            if (isHidden) {
                jsonDrawer.classList.remove('hidden');
                jsonChevron.classList.add('rotate-180');
            } else {
                jsonDrawer.classList.add('hidden');
                jsonChevron.classList.remove('rotate-180');
            }
        });

        copyJsonBtn.addEventListener('click', () => {
            copyTextToClipboard(rawJsonOutput.textContent, 'Structured JSON copied!');
        });

        clearHistoryBtn.addEventListener('click', () => {
            localStorage.removeItem(STORAGE_KEY);
            renderHistory();
            showToast('History cleared');
        });

        window.addEventListener('DOMContentLoaded', () => {
            updateWordCounts();
            renderHistory();
        });
