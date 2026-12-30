
import React, { useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import api from '../utils/api';
import {
    ClipboardDocumentIcon,
    CheckIcon,
    DocumentArrowUpIcon,
    XMarkIcon
} from '@heroicons/react/24/outline';

const Dashboard = () => {
    const [prompt, setPrompt] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [copied, setCopied] = useState('');
    const [resume, setResume] = useState(null);

    const fileInputRef = useRef(null);

    // Handle resume selection
    const handleResumeChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        // Validate PDF format
        if (
            file.type !== 'application/pdf' &&
            !file.name.toLowerCase().endsWith('.pdf')
        ) {
            toast.error('Only PDF resumes are allowed.');
            e.target.value = '';
            return;
        }

        // Validate file size (5 MB)
        const maxSize = 5 * 1024 * 1024;

        if (file.size > maxSize) {
            toast.error('Resume must be smaller than 5 MB.');
            e.target.value = '';
            return;
        }

        setResume(file);
        toast.success('Resume attached successfully!');
    };

    // Remove selected resume
    const handleRemoveResume = () => {
        setResume(null);

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Generate email
    const handleGenerate = async (e) => {
        e.preventDefault();

        if (!prompt.trim()) {
            toast.error('Please enter a prompt.');
            return;
        }

        setLoading(true);

        try {
            let data;

            if (resume) {
                // Resume-based generation
                const formData = new FormData();

                formData.append('prompt', prompt);
                formData.append('resume', resume);

                const response = await api.post(
                    '/ai/generate-email',
                    formData
                );

                data = response.data;
            } else {
                // Existing prompt-only generation
                const response = await api.post(
                    '/ai/generate-email',
                    { prompt }
                );

                data = response.data;
            }

            setResult(data);
            toast.success('Successfully generated!');

        } catch (error) {
            console.error('Email generation error:', error);

            toast.error(
                error.response?.data?.message ||
                'Failed to generate. Please try again.'
            );

        } finally {
            setLoading(false);
        }
    };

    // Copy generated content
    const copyToClipboard = (text, type) => {
        navigator.clipboard.writeText(text);
        setCopied(type);
        toast.success('Copied to clipboard!');
        setTimeout(() => setCopied(''), 2000);
    };

    // Result card component
    const ResultCard = ({ title, content, type }) => (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm mb-4">
            <div className="flex justify-between items-center mb-3">
                <h3 className="font-medium text-gray-800">{title}</h3>

                <button
                    onClick={() => copyToClipboard(content, type)}
                    className="text-gray-400 hover:text-primary-600 transition-colors"
                    title="Copy"
                >
                    {copied === type ? (
                        <CheckIcon className="w-5 h-5 text-green-500" />
                    ) : (
                        <ClipboardDocumentIcon className="w-5 h-5" />
                    )}
                </button>
            </div>

            <p className="text-sm text-gray-600 whitespace-pre-wrap">
                {content}
            </p>
        </div>
    );

    return (
        <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-6 h-[calc(100vh-8rem)]">

            {/* Input Section */}
            <div className="w-full lg:w-1/3 bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col">

                <h2 className="text-lg font-semibold text-gray-800 mb-4">
                    New Campaign
                </h2>

                <form onSubmit={handleGenerate} className="flex-1 flex flex-col">

                    {/* Prompt */}
                    <label className="text-sm font-medium text-gray-700 mb-2">
                        Context / Prompt
                    </label>

                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        className="flex-1 w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-shadow resize-none"
                        placeholder="e.g. Write a cold email to a marketing director at a SaaS company offering our AI-driven analytics tool..."
                    />

                    {/* Resume Upload */}
                    <div className="mt-4">

                        <label className="text-sm font-medium text-gray-700 mb-2 block">
                            Attach Resume
                            <span className="text-gray-400 font-normal">
                                {' '}(Optional)
                            </span>
                        </label>

                        {!resume ? (
                            <label
                                htmlFor="resume"
                                className="flex items-center justify-center gap-2 w-full border-2 border-dashed border-gray-300 rounded-lg p-4 cursor-pointer hover:border-primary-500 hover:bg-gray-50 transition-colors"
                            >
                                <DocumentArrowUpIcon className="w-6 h-6 text-gray-500" />

                                <span className="text-sm text-gray-600">
                                    Upload PDF resume
                                </span>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    id="resume"
                                    accept=".pdf,application/pdf"
                                    onChange={handleResumeChange}
                                    className="hidden"
                                />
                            </label>
                        ) : (
                            <div className="flex items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-lg p-3">

                                <div className="flex items-center gap-2 min-w-0">
                                    <DocumentArrowUpIcon className="w-5 h-5 text-primary-600 flex-shrink-0" />

                                    <div className="min-w-0">
                                        <p className="text-sm text-gray-700 truncate">
                                            {resume.name}
                                        </p>

                                        <p className="text-xs text-gray-400">
                                            {(resume.size / (1024 * 1024)).toFixed(2)} MB
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleRemoveResume}
                                    className="text-gray-400 hover:text-red-500"
                                    title="Remove resume"
                                >
                                    <XMarkIcon className="w-5 h-5" />
                                </button>

                            </div>
                        )}

                        <p className="text-xs text-gray-400 mt-2">
                            PDF only · Maximum file size: 5 MB
                        </p>
                    </div>

                    {/* Generate Button */}
                    <button
                        type="submit"
                        disabled={loading || !prompt.trim()}
                        className="mt-4 w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <span className="flex items-center">
                                <svg
                                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                >
                                    <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="4"
                                    />

                                    <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                    />
                                </svg>

                                Generating...
                            </span>
                        ) : 'Generate Output'}
                    </button>

                </form>
            </div>

            {/* Output Section */}
            <div className="w-full lg:w-2/3 flex flex-col overflow-y-auto">

                {result ? (
                    <div>
                        <h2 className="text-lg font-semibold text-gray-800 mb-4">
                            AI Results
                        </h2>

                        <ResultCard
                            title="Subject Line"
                            content={result.subject}
                            type="subject"
                        />

                        <ResultCard
                            title="Cold Email"
                            content={result.emailBody}
                            type="email"
                        />

                        <ResultCard
                            title="LinkedIn DM"
                            content={result.linkedInDM}
                            type="linkedin"
                        />

                        <ResultCard
                            title="Follow-up Email"
                            content={result.followUpEmail}
                            type="followup"
                        />
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-400 bg-white border border-gray-200 rounded-xl">

                        <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                            <ClipboardDocumentIcon className="w-8 h-8 text-gray-400" />
                        </div>

                        <p className="text-sm">
                            Submit a prompt to generate AI outputs.
                        </p>

                    </div>
                )}

            </div>
        </div>
    );
};

export default Dashboard;
