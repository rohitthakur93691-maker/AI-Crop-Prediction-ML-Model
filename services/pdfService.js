import PDFDocument from 'pdfkit';

/**
 * Generate a downloadable A4 PDF Crop Advisory Report using pdfkit.
 */
export function generateAdvisoryPdfBuffer(advisory) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { input, topRecommendation, alternatives, fertilizerPlan, cropRotation } = advisory;
    const econ = topRecommendation.economicsAndRisk;

    // Header
    doc
      .fontSize(20)
      .fillColor('#15803d')
      .text('AI Crop Advisor — Precision Agriculture Report', { align: 'left' });
    doc
      .fontSize(10)
      .fillColor('#4b5563')
      .text(`Generated: ${new Date(advisory.generatedAt).toLocaleString('en-IN')} | Location: ${input.location || 'Custom Field'} | Model: ${advisory.modelUsed}`);
    doc.moveDown(0.8);

    // Divider
    doc.moveTo(45, doc.y).lineTo(550, doc.y).strokeColor('#d1d5db').stroke();
    doc.moveDown(0.8);

    // Soil & Weather Inputs
    doc.fontSize(13).fillColor('#111827').text('1. Field Soil & Weather Parameters');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#374151')
      .text(
        `Nitrogen (N): ${input.N} kg/ha   |   Phosphorus (P): ${input.P} kg/ha   |   Potassium (K): ${input.K} kg/ha\n` +
        `Soil pH: ${input.ph}   |   Temperature: ${input.temperature} °C   |   Humidity: ${input.humidity}%   |   Rainfall: ${input.rainfall} mm`
      );
    doc.moveDown(1);

    // Primary Recommendation
    doc.fontSize(13).fillColor('#15803d').text(`2. Top Recommended Crop: ${topRecommendation.name}`);
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#374151')
      .text(
        `Confidence: ${topRecommendation.confidencePercent}%   |   Agronomic Match: ${topRecommendation.avgMatchPercent}%   |   ` +
        `Season: ${topRecommendation.season}   |   Duration: ${topRecommendation.durationDays} days   |   Water Need: ${topRecommendation.waterNeed}`
      );
    doc.moveDown(0.3);
    doc.text(topRecommendation.description);
    doc.moveDown(0.6);

    if (alternatives && alternatives.length > 0) {
      doc
        .fontSize(10)
        .fillColor('#4b5563')
        .text(
          'Alternative Crops: ' +
            alternatives.map((a) => `${a.name} (${a.confidencePercent}% confidence)`).join('  •  ')
        );
      doc.moveDown(0.8);
    }

    // Explainability
    doc.fontSize(13).fillColor('#111827').text('3. Why This Crop Was Recommended');
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#374151');
    for (const f of topRecommendation.featureBreakdown) {
      doc.text(`• [${f.status} - ${f.matchPercent}%] ${f.explanation}`);
    }
    doc.moveDown(0.8);

    // Economics & Risk
    doc.fontSize(13).fillColor('#111827').text('4. Approximate Profit & Risk Estimate (Per Acre)');
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor('#374151')
      .text(
        `Estimated Yield: ~${econ.estimatedYieldQuintals} quintals/acre   |   Market Price: ~INR ${econ.marketPricePerQuintalInr}/quintal\n` +
        `Estimated Revenue: ~INR ${econ.estimatedRevenueInr.toLocaleString('en-IN')}   |   Estimated Cost: ~INR ${econ.estimatedCostInr.toLocaleString('en-IN')}\n` +
        `Estimated Net Profit: ~INR ${econ.estimatedProfitInr.toLocaleString('en-IN')} (ROI: ~${econ.roiPercent}%)   |   Risk Level: ${econ.riskLevel}`
      );
    doc.moveDown(0.2);
    doc.fontSize(8.5).fillColor('#6b7280').text(`Note: ${econ.disclaimer}`);
    doc.moveDown(0.8);

    // Fertilizer Plan
    doc.fontSize(13).fillColor('#111827').text('5. Fertilizer & Soil Health Plan');
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#374151').text(fertilizerPlan.summaryNote);
    doc.moveDown(0.3);
    for (const n of fertilizerPlan.nutrients) {
      doc.text(`• ${n.nutrient} (${n.status}): ${n.advice}`);
    }
    doc.moveDown(0.8);

    // Crop Rotation
    if (cropRotation && cropRotation.length > 0) {
      doc.fontSize(13).fillColor('#111827').text('6. Suggested Crop Rotation');
      doc.moveDown(0.3);
      doc.fontSize(9.5).fillColor('#374151');
      for (const r of cropRotation) {
        doc.text(`• ${r.name} (${r.season}, ${r.durationDays} days): ${r.benefit}`);
      }
    }

    doc.end();
  });
}
