const fs = require('fs');
const mongoose = require('mongoose');
const Report = require('../models/Report');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { generateProjectReport } = require('../services/reports/reportGenerator');

const getProjectReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ project: req.project._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    data: { reports },
  });
});

const createReport = asyncHandler(async (req, res) => {
  const { format = 'pdf', title, startDate, endDate, sources, brands, sentiment } = req.body;
  const io = req.app.get('io');

  const report = await generateProjectReport({
    project: req.project,
    user: req.user,
    format,
    title,
    filters: { startDate, endDate, sources, brands, sentiment },
    io,
  });

  res.status(201).json({
    success: true,
    message: `${format.toUpperCase()} report generated successfully.`,
    data: { report },
  });
});

const downloadReport = asyncHandler(async (req, res) => {
  const { reportId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw new ApiError(400, 'Invalid report ID.');
  }

  const report = await Report.findById(reportId);
  if (!report) {
    throw new ApiError(404, 'Report not found.');
  }
  if (report.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to download this report.');
  }

  if (!fs.existsSync(report.filePath)) {
    throw new ApiError(404, 'Report file no longer exists on disk.');
  }

  const contentType = report.format === 'csv' ? 'text/csv' : 'application/pdf';
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${report.fileName}"`);
  fs.createReadStream(report.filePath).pipe(res);
});

const deleteReport = asyncHandler(async (req, res) => {
  const { reportId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw new ApiError(400, 'Invalid report ID.');
  }

  const report = await Report.findById(reportId);
  if (!report) {
    throw new ApiError(404, 'Report not found.');
  }
  if (report.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to delete this report.');
  }

  if (report.filePath && fs.existsSync(report.filePath)) {
    fs.unlinkSync(report.filePath);
  }
  await Report.deleteOne({ _id: report._id });

  res.status(200).json({
    success: true,
    message: 'Report deleted successfully.',
  });
});

module.exports = {
  getProjectReports,
  createReport,
  downloadReport,
  deleteReport,
};
