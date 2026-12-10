import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RequiredSupplyInput {
  itemName: string;
  quantity: number;
  unit: string;
}

interface IncidentInput {
  id: string;
  name: string;
  type: string;
  severity: string;
  location: string;
  affectedPeople: number;
  requiredSupplies: RequiredSupplyInput[];
  description: string;
  status: string;
}

interface SupplyInput {
  id: string;
  itemName: string;
  category: string;
  availableQuantity: number;
  reorderLevel: number;
  unit: string;
  supplierName: string;
  warehouseLocation: string;
}

interface VehicleInput {
  id: string;
  vehicleCode: string;
  vehicleType: string;
  driverName: string;
  currentLocation: string;
  capacityKg: number;
  status: string;
}

interface RouteInput {
  id: string;
  name: string;
  originWarehouse: string;
  destination: string;
  distanceKm: number;
  estimatedTimeMin: number;
  hazardStatus: 'Safe' | 'Caution' | 'Blocked';
  hazardNotes: string;
}

interface AllocationItem {
  supplyId: string;
  itemName: string;
  requestedQty: number;
  allocatedQty: number;
  unit: string;
  warehouseLocation: string;
}

interface ShortageItem {
  itemName: string;
  requestedQty: number;
  availableQty: number;
  shortfall: number;
  unit: string;
}

interface CoordinatedAgentResult {
  emergencyMonitoring: {
    task: string;
    severityAssessment: string;
    urgencyLevel: 'Critical' | 'High' | 'Medium' | 'Low';
    estimatedLoadKg: number;
    resultSummary: string;
    keyFindings: string[];
  };
  supplyManagement: {
    task: string;
    canFulfillAll: boolean;
    allocations: AllocationItem[];
    shortages: ShortageItem[];
    primaryWarehouse: string;
    resultSummary: string;
  };
  routePlanning: {
    task: string;
    selectedRouteId: string | null;
    routeName: string;
    originWarehouse: string;
    destination: string;
    distanceKm: number;
    estimatedTimeMin: number;
    hazardStatus: 'Safe' | 'Caution' | 'Blocked';
    routeAvailable: boolean;
    resultSummary: string;
  };
  fleetCoordination: {
    task: string;
    selectedVehicleId: string | null;
    vehicleCode: string;
    vehicleType: string;
    driverName: string;
    capacityKg: number;
    vehicleAvailable: boolean;
    resultSummary: string;
  };
  centralCoordination: {
    task: string;
    canDispatchOrder: boolean;
    recommendedPriority: 'Critical' | 'High' | 'Medium' | 'Low';
    missingResources: string[];
    resultSummary: string;
    actionPlan: string;
  };
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function computeDeterministicPlan(
  incident: IncidentInput,
  inventory: SupplyInput[],
  fleet: VehicleInput[],
  routes: RouteInput[]
): CoordinatedAgentResult {
  // 1. Emergency Checker
  const severity = (['Critical', 'High', 'Medium', 'Low'].includes(incident.severity)
    ? incident.severity
    : 'High') as 'Critical' | 'High' | 'Medium' | 'Low';

  const requiredSupplies = Array.isArray(incident.requiredSupplies)
    ? incident.requiredSupplies
    : [];

  const totalUnitsRequested = requiredSupplies.reduce(
    (sum, req) => sum + Math.max(0, Number(req.quantity) || 0),
    0
  );

  const estimatedLoadKg = Math.max(
    450,
    Math.min(
      9500,
      requiredSupplies.reduce((kg, item) => {
        const lower = String(item.itemName ?? '').toLowerCase();
        const qty = Math.max(0, Number(item.quantity) || 0);
        if (lower.includes('water')) return kg + qty * 1.2;
        if (lower.includes('food')) return kg + qty * 0.8;
        if (lower.includes('blanket')) return kg + qty * 1.5;
        if (lower.includes('medical') || lower.includes('first') || lower.includes('medicine')) {
          return kg + qty * 0.6;
        }
        return kg + qty * 1.0;
      }, 0)
    )
  );

  // 2. Supply Checker
  const allocations: AllocationItem[] = [];
  const shortages: ShortageItem[] = [];
  const warehouseVotes = new Map<string, number>();
  const remainingStock = new Map<string, number>();
  for (const inv of inventory) {
    remainingStock.set(inv.id, Math.max(0, Number(inv.availableQuantity) || 0));
  }

  for (const req of requiredSupplies) {
    const reqQty = Math.max(1, Math.round(Number(req.quantity) || 0));
    const reqNorm = normalizeName(req.itemName);

    const candidates = inventory
      .filter((inv) => {
        const invName = normalizeName(inv.itemName);
        const invCat = normalizeName(inv.category);
        return (
          invName.includes(reqNorm) ||
          reqNorm.includes(invName) ||
          invCat.includes(reqNorm) ||
          reqNorm.includes(invCat)
        );
      })
      .sort((a, b) => (remainingStock.get(b.id) ?? 0) - (remainingStock.get(a.id) ?? 0));

    const bestMatch = candidates[0];
    const bestRemaining = bestMatch ? (remainingStock.get(bestMatch.id) ?? 0) : 0;

    if (bestMatch && bestRemaining >= reqQty) {
      remainingStock.set(bestMatch.id, bestRemaining - reqQty);
      allocations.push({
        supplyId: bestMatch.id,
        itemName: bestMatch.itemName,
        requestedQty: reqQty,
        allocatedQty: reqQty,
        unit: bestMatch.unit,
        warehouseLocation: bestMatch.warehouseLocation,
      });
      warehouseVotes.set(
        bestMatch.warehouseLocation,
        (warehouseVotes.get(bestMatch.warehouseLocation) ?? 0) + 1
      );
    } else {
      const totalAcrossAll = candidates.reduce(
        (acc, c) => acc + (remainingStock.get(c.id) ?? 0),
        0
      );
      if (totalAcrossAll >= reqQty && candidates.length > 0) {
        let remaining = reqQty;
        for (const candidate of candidates) {
          if (remaining <= 0) break;
          const avail = remainingStock.get(candidate.id) ?? 0;
          if (avail <= 0) continue;
          const take = Math.min(avail, remaining);
          remainingStock.set(candidate.id, avail - take);
          allocations.push({
            supplyId: candidate.id,
            itemName: candidate.itemName,
            requestedQty: take,
            allocatedQty: take,
            unit: candidate.unit,
            warehouseLocation: candidate.warehouseLocation,
          });
          warehouseVotes.set(
            candidate.warehouseLocation,
            (warehouseVotes.get(candidate.warehouseLocation) ?? 0) + 1
          );
          remaining -= take;
        }
      } else {
        shortages.push({
          itemName: req.itemName,
          requestedQty: reqQty,
          availableQty: totalAcrossAll,
          shortfall: Math.max(1, reqQty - totalAcrossAll),
          unit: bestMatch?.unit || req.unit || 'units',
        });
      }
    }
  }

  let primaryWarehouse = 'Rajampet Central Relief Depot';
  let topVotes = -1;
  for (const [wh, votes] of warehouseVotes.entries()) {
    if (votes > topVotes) {
      topVotes = votes;
      primaryWarehouse = wh;
    }
  }

  const canFulfillAll = shortages.length === 0 && allocations.length > 0;

  // 3. Route Checker
  const destNorm = normalizeName(incident.location);
  const matchingRoutes = routes.filter((r) => {
    const rDest = normalizeName(r.destination);
    return rDest.includes(destNorm) || destNorm.includes(rDest);
  });
  const poolRoutes = matchingRoutes.length > 0 ? matchingRoutes : routes;

  const usableRoutes = poolRoutes
    .filter((r) => r.hazardStatus !== 'Blocked')
    .sort((a, b) => {
      const hazardRank = (h: string) => (h === 'Safe' ? 0 : h === 'Caution' ? 1 : 2);
      const hrDiff = hazardRank(a.hazardStatus) - hazardRank(b.hazardStatus);
      if (hrDiff !== 0) return hrDiff;
      const aMatch = normalizeName(a.originWarehouse) === normalizeName(primaryWarehouse) ? 0 : 1;
      const bMatch = normalizeName(b.originWarehouse) === normalizeName(primaryWarehouse) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.estimatedTimeMin - b.estimatedTimeMin;
    });

  const bestRoute = usableRoutes[0] ?? null;

  // 4. Vehicle Manager
  const availableVehicles = fleet
    .filter((v) => v.status === 'Available')
    .sort((a, b) => {
      const aFits = a.capacityKg >= estimatedLoadKg ? 0 : 1;
      const bFits = b.capacityKg >= estimatedLoadKg ? 0 : 1;
      if (aFits !== bFits) return aFits - bFits;
      if (aFits === 0 && bFits === 0) return a.capacityKg - b.capacityKg;
      return b.capacityKg - a.capacityKg;
    });

  const bestVehicle = availableVehicles[0] ?? null;
  const capacityAdequate = bestVehicle ? bestVehicle.capacityKg >= Math.min(estimatedLoadKg, 500) : false;

  // 5. Main Coordinator
  const missingResources: string[] = [];
  for (const s of shortages) {
    missingResources.push(
      `${s.itemName}: need ${s.requestedQty} ${s.unit}, only ${s.availableQty} ${s.unit} in stock (short by ${s.shortfall} ${s.unit})`
    );
  }
  if (!bestVehicle) {
    missingResources.push('No vehicle is free right now. Please free a vehicle or add a new one.');
  }
  if (!bestRoute) {
    missingResources.push(`All sample roads to ${incident.location} are currently marked blocked.`);
  }

  const canDispatchOrder = canFulfillAll && Boolean(bestVehicle) && Boolean(bestRoute);

  return {
    emergencyMonitoring: {
      task: `Checked ${incident.type} emergency at ${incident.location} (${incident.affectedPeople.toLocaleString()} people affected)`,
      severityAssessment: `${severity} urgency ${incident.type.toLowerCase()} in ${incident.location}. Total supply weight is about ${Math.round(estimatedLoadKg)} kg across ${requiredSupplies.length} item types (${totalUnitsRequested.toLocaleString()} items).`,
      urgencyLevel: severity,
      estimatedLoadKg: Math.round(estimatedLoadKg),
      resultSummary: `${severity} urgency confirmed · ${incident.affectedPeople.toLocaleString()} people need help · Load weight about ${Math.round(estimatedLoadKg)} kg.`,
      keyFindings: [
        `This is a ${severity.toLowerCase()} urgency ${incident.type.toLowerCase()} in ${incident.location}.`,
        `${incident.affectedPeople.toLocaleString()} people need quick supply support.`,
        `${requiredSupplies.length} supply types are needed for this trip.`,
      ],
    },
    supplyManagement: {
      task: `Checked ${inventory.length} warehouse items against ${requiredSupplies.length} needed supplies`,
      canFulfillAll,
      allocations,
      shortages,
      primaryWarehouse,
      resultSummary: canFulfillAll
        ? `All ${allocations.length} needed supply items are ready to pack at ${primaryWarehouse}.`
        : requiredSupplies.length === 0
          ? 'No supply items were listed for this emergency yet.'
          : `Not enough stock for ${shortages.length} of ${requiredSupplies.length} needed items. Please restock first.`,
    },
    routePlanning: {
      task: `Checked ${poolRoutes.length} sample roads to ${incident.location}`,
      selectedRouteId: bestRoute ? bestRoute.id : null,
      routeName: bestRoute ? bestRoute.name : 'No open road found',
      originWarehouse: bestRoute ? bestRoute.originWarehouse : primaryWarehouse,
      destination: bestRoute ? bestRoute.destination : incident.location,
      distanceKm: bestRoute ? bestRoute.distanceKm : 0,
      estimatedTimeMin: bestRoute ? bestRoute.estimatedTimeMin : 0,
      hazardStatus: bestRoute ? bestRoute.hazardStatus : 'Blocked',
      routeAvailable: Boolean(bestRoute),
      resultSummary: bestRoute
        ? `Best road: ${bestRoute.name} (${bestRoute.distanceKm} km, about ${bestRoute.estimatedTimeMin} min) — ${bestRoute.hazardStatus} (sample check).`
        : `All sample roads to ${incident.location} are marked blocked right now.`,
    },
    fleetCoordination: {
      task: `Checked ${fleet.length} vehicles (${availableVehicles.length} ready) for a ${Math.round(estimatedLoadKg)} kg load`,
      selectedVehicleId: bestVehicle ? bestVehicle.id : null,
      vehicleCode: bestVehicle ? bestVehicle.vehicleCode : 'None Ready',
      vehicleType: bestVehicle ? bestVehicle.vehicleType : 'Not Available',
      driverName: bestVehicle ? bestVehicle.driverName : 'None',
      capacityKg: bestVehicle ? bestVehicle.capacityKg : 0,
      vehicleAvailable: Boolean(bestVehicle),
      resultSummary: bestVehicle
        ? `Picked ${bestVehicle.vehicleCode} (${bestVehicle.vehicleType}, carries up to ${bestVehicle.capacityKg.toLocaleString()} kg) with driver ${bestVehicle.driverName}${capacityAdequate ? '' : ' — may need two trips'}.`
        : `No vehicle is ready right now. Finish a current delivery or add another vehicle.`,
    },
    centralCoordination: {
      task: `Combined all 4 checks to prepare a delivery plan for ${incident.name}`,
      canDispatchOrder,
      recommendedPriority: severity,
      missingResources,
      resultSummary: canDispatchOrder
        ? `Delivery ready: ${bestVehicle!.vehicleCode} will take ${allocations.length} supply items along ${bestRoute!.name}.`
        : `Delivery paused: ${missingResources.length} missing item(s) must be fixed before sending.`,
      actionPlan: canDispatchOrder
        ? `Pack ${allocations.map((a) => `${a.allocatedQty} ${a.unit} ${a.itemName}`).join(', ')} at ${primaryWarehouse}. Send ${bestVehicle!.vehicleCode} (Driver: ${bestVehicle!.driverName}) on ${bestRoute!.name} (about ${bestRoute!.estimatedTimeMin} min, sample estimate).`
        : `No delivery was created because some items or a vehicle are missing: ${missingResources.join('; ')}.`,
    },
  };
}

const coordinationResponseSchema = {
  type: Type.OBJECT,
  properties: {
    emergencyMonitoringSummary: {
      type: Type.STRING,
      description: '1-2 short, very simple sentences explaining the emergency and how many people need help.',
    },
    emergencyKeyFindings: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-3 short, plain-English bullet points about the emergency.',
    },
    supplyManagementSummary: {
      type: Type.STRING,
      description: '1-2 short, simple sentences saying whether supplies are ready or what is missing.',
    },
    routePlanningSummary: {
      type: Type.STRING,
      description: '1-2 short, simple sentences naming the recommended sample road and travel time.',
    },
    fleetCoordinationSummary: {
      type: Type.STRING,
      description: '1-2 short, simple sentences naming the chosen vehicle and driver, or saying no vehicle is free.',
    },
    centralRecommendation: {
      type: Type.STRING,
      description: '1-2 short, simple sentences giving the final go or hold decision.',
    },
    centralActionPlan: {
      type: Type.STRING,
      description: 'Simple, friendly step-by-step instructions for warehouse staff and drivers.',
    },
  },
  required: [
    'emergencyMonitoringSummary',
    'emergencyKeyFindings',
    'supplyManagementSummary',
    'routePlanningSummary',
    'fleetCoordinationSummary',
    'centralRecommendation',
    'centralActionPlan',
  ],
};

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/coordinate-emergency', async (req, res) => {
    try {
      const { incident, inventory, fleet, routes } = req.body as {
        incident?: IncidentInput;
        inventory?: SupplyInput[];
        fleet?: VehicleInput[];
        routes?: RouteInput[];
      };

      if (!incident || !Array.isArray(inventory) || !Array.isArray(fleet) || !Array.isArray(routes)) {
        res.status(400).json({
          error: 'Some required emergency details are missing. Please try again.',
        });
        return;
      }

      const deterministic = computeDeterministicPlan(incident, inventory, fleet, routes);

      const apiKey = process.env.GEMINI_API_KEY;
      const hasValidKey = Boolean(apiKey && apiKey.trim() !== '' && apiKey !== 'MY_GEMINI_API_KEY');

      if (!hasValidKey) {
        res.json({
          mode: 'local_fallback',
          model: 'built-in-checker',
          fallbackReason: 'Online smart assistant is not connected, so the built-in backup planner was used.',
          coordination: deterministic,
          generatedAt: new Date().toISOString(),
        });
        return;
      }

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            timeout: 12000,
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const prompt = `You are helping coordinate an emergency supply delivery in Rajampet / Annamayya District, Andhra Pradesh (sample test data).

Write in VERY SIMPLE, EVERYDAY ENGLISH that volunteers, drivers, warehouse workers, and students can read easily. Use short sentences. Avoid technical words like "manifest", "payload", "corridor", "staging", "telemetry", or "logistics".

Strictly follow the verified facts below. Never invent extra stock, vehicles, or roads, and always note that road checks are sample estimates (not live traffic).

EMERGENCY:
- Name: ${incident.name}
- Type: ${incident.type}
- Urgency: ${incident.severity}
- Place: ${incident.location}
- People Affected: ${incident.affectedPeople}
- Details: ${incident.description}
- Supplies Needed: ${(Array.isArray(incident.requiredSupplies) ? incident.requiredSupplies : []).map((s) => `${s.quantity} ${s.unit} of ${s.itemName}`).join(', ') || 'None specified'}

VERIFIED FACTS:
- Estimated Load Weight: ${deterministic.emergencyMonitoring.estimatedLoadKg} kg
- All Supplies Available: ${deterministic.supplyManagement.canFulfillAll}
- Ready Supplies: ${deterministic.supplyManagement.allocations.map((a) => `${a.allocatedQty} ${a.unit} ${a.itemName} from ${a.warehouseLocation}`).join('; ') || 'None'}
- Missing Supplies: ${deterministic.supplyManagement.shortages.map((s) => `${s.itemName} (need ${s.requestedQty}, have ${s.availableQty}, short by ${s.shortfall} ${s.unit})`).join('; ') || 'None'}
- Chosen Sample Road: ${deterministic.routePlanning.routeAvailable ? `${deterministic.routePlanning.routeName} (${deterministic.routePlanning.distanceKm} km, about ${deterministic.routePlanning.estimatedTimeMin} min, ${deterministic.routePlanning.hazardStatus} sample check)` : 'No open road available'}
- Chosen Vehicle: ${deterministic.fleetCoordination.vehicleAvailable ? `${deterministic.fleetCoordination.vehicleCode} (${deterministic.fleetCoordination.vehicleType}, holds ${deterministic.fleetCoordination.capacityKg} kg, Driver: ${deterministic.fleetCoordination.driverName})` : 'No vehicle ready'}
- Ready to Send Delivery: ${deterministic.centralCoordination.canDispatchOrder}
- Missing Items: ${deterministic.centralCoordination.missingResources.join('; ') || 'None'}

Write clear, short, friendly summaries for all 5 helpers (Emergency Checker, Supply Checker, Route Checker, Vehicle Manager, and Main Coordinator).`;

        let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
        const response = await Promise.race([
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              systemInstruction:
                'Write in very simple, clear, everyday English with short sentences. Never use technical jargon. Be calm, friendly, and accurate.',
              responseMimeType: 'application/json',
              responseSchema: coordinationResponseSchema,
            },
          }),
          new Promise<never>((_resolve, reject) => {
            timeoutHandle = setTimeout(() => {
              reject(new Error('Gemini request timed out after 12 seconds'));
            }, 12000);
          }),
        ]).finally(() => {
          if (timeoutHandle) clearTimeout(timeoutHandle);
        });

        const rawText = (response.text ?? '').trim();
        const parsed = JSON.parse(rawText) as {
          emergencyMonitoringSummary?: string;
          emergencyKeyFindings?: string[];
          supplyManagementSummary?: string;
          routePlanningSummary?: string;
          fleetCoordinationSummary?: string;
          centralRecommendation?: string;
          centralActionPlan?: string;
        };

        const merged: CoordinatedAgentResult = {
          emergencyMonitoring: {
            ...deterministic.emergencyMonitoring,
            resultSummary: parsed.emergencyMonitoringSummary || deterministic.emergencyMonitoring.resultSummary,
            keyFindings:
              Array.isArray(parsed.emergencyKeyFindings) && parsed.emergencyKeyFindings.length > 0
                ? parsed.emergencyKeyFindings.slice(0, 3)
                : deterministic.emergencyMonitoring.keyFindings,
          },
          supplyManagement: {
            ...deterministic.supplyManagement,
            resultSummary: parsed.supplyManagementSummary || deterministic.supplyManagement.resultSummary,
          },
          routePlanning: {
            ...deterministic.routePlanning,
            resultSummary: parsed.routePlanningSummary || deterministic.routePlanning.resultSummary,
          },
          fleetCoordination: {
            ...deterministic.fleetCoordination,
            resultSummary: parsed.fleetCoordinationSummary || deterministic.fleetCoordination.resultSummary,
          },
          centralCoordination: {
            ...deterministic.centralCoordination,
            resultSummary: parsed.centralRecommendation || deterministic.centralCoordination.resultSummary,
            actionPlan: parsed.centralActionPlan || deterministic.centralCoordination.actionPlan,
          },
        };

        res.json({
          mode: 'gemini_ai',
          model: 'gemini-4-hydrogen',
          coordination: merged,
          generatedAt: new Date().toISOString(),
        });
      } catch (aiError) {
        console.warn(
          'Gemini coordination unavailable; falling back to local planner:',
          aiError instanceof Error ? aiError.message : 'Unknown error'
        );
        res.json({
          mode: 'local_fallback',
          model: 'built-in-checker',
          fallbackReason:
            'Online smart assistant is temporarily busy right now. Used the built-in backup planner instead.',
          coordination: deterministic,
          generatedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong on the server.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`RESQSWARM server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
