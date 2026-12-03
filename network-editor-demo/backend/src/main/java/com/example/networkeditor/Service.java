package com.example.networkeditor;

import com.powsybl.commons.PowsyblException;
import com.powsybl.iidm.network.*;
import com.powsybl.iidm.network.extensions.BusbarSectionPosition;
import com.powsybl.iidm.network.extensions.ConnectablePosition;
import com.powsybl.iidm.network.extensions.ConnectablePositionAdder;
import com.powsybl.iidm.network.util.BusbarSectionFinderTraverser;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@org.springframework.stereotype.Service
public class Service {

    public Map<String, Map<String, Object>> readProperties(Network network, String vlId) {
        VoltageLevel voltageLevel = network.getVoltageLevel(vlId);
        if (voltageLevel == null) {
            throw new PowsyblException("Unknown voltage level '" + vlId + "'");
        }

        Map<String, Map<String, Object>> properties = new LinkedHashMap<>();
        voltageLevel.getSwitches().forEach(aSwitch -> properties.put(aSwitch.getId(), readProperties(aSwitch)));
        voltageLevel.getConnectables().forEach(connectable -> properties.put(connectable.getId(), readProperties(connectable)));
        return properties;
    }

    private Map<String, Object> readProperties(Identifiable<?> identifiable) {
        Map<String, Object> properties = new LinkedHashMap<>();

        if (identifiable instanceof Switch aSwitch) {
            properties.put("open", aSwitch.isOpen());

        } else if (identifiable instanceof Load load) {
            putDouble(properties, "p0", load.getP0());
            putDouble(properties, "q0", load.getQ0());

        } else if (identifiable instanceof Generator generator) {
            putDouble(properties, "minP", generator.getMinP());
            putDouble(properties, "maxP", generator.getMaxP());
            putDouble(properties, "targetP", generator.getTargetP());
            putDouble(properties, "targetQ", generator.getTargetQ());
            putDouble(properties, "targetV", generator.getTargetV());
            properties.put("voltageRegulatorOn", generator.isVoltageRegulatorOn());

        } else if (identifiable instanceof Battery battery) {
            putDouble(properties, "minP", battery.getMinP());
            putDouble(properties, "maxP", battery.getMaxP());
            putDouble(properties, "targetP", battery.getTargetP());
            putDouble(properties, "targetQ", battery.getTargetQ());

        } else if (identifiable instanceof ShuntCompensator shunt) {
            properties.put("sectionCount", shunt.getSectionCount());
            properties.put("maximumSectionCount", shunt.getMaximumSectionCount());
            if (shunt.getModelType() == ShuntCompensatorModelType.LINEAR) {
                ShuntCompensatorLinearModel model = shunt.getModel(ShuntCompensatorLinearModel.class);
                putDouble(properties, "bPerSection", model.getBPerSection());
                putDouble(properties, "gPerSection", model.getGPerSection());
            }

        } else if (identifiable instanceof StaticVarCompensator svc) {
            putDouble(properties, "bMin", svc.getBmin());
            putDouble(properties, "bMax", svc.getBmax());
            putDouble(properties, "voltageSetpoint", svc.getVoltageSetpoint());
            putDouble(properties, "reactivePowerSetpoint", svc.getReactivePowerSetpoint());
            properties.put("regulationMode", svc.getRegulationMode().name());
            properties.put("isRegulating", svc.isRegulating());

        } else if (identifiable instanceof VscConverterStation vsc) {
            putDouble(properties, "lossFactor", vsc.getLossFactor());
            putDouble(properties, "voltageSetpoint", vsc.getVoltageSetpoint());
            putDouble(properties, "reactivePowerSetpoint", vsc.getReactivePowerSetpoint());
            properties.put("voltageRegulatorOn", vsc.isVoltageRegulatorOn());

        } else if (identifiable instanceof LccConverterStation lcc) {
            putDouble(properties, "lossFactor", lcc.getLossFactor());
            putDouble(properties, "powerFactor", lcc.getPowerFactor());

        } else if (identifiable instanceof BoundaryLine boundaryLine) {
            putDouble(properties, "p0", boundaryLine.getP0());
            putDouble(properties, "q0", boundaryLine.getQ0());
            putDouble(properties, "r", boundaryLine.getR());
            putDouble(properties, "x", boundaryLine.getX());
            putDouble(properties, "g", boundaryLine.getG());
            putDouble(properties, "b", boundaryLine.getB());

        } else if (identifiable instanceof Line line) {
            putDouble(properties, "r", line.getR());
            putDouble(properties, "x", line.getX());

        } else if (identifiable instanceof TwoWindingsTransformer transformer) {
            putDouble(properties, "r", transformer.getR());
            putDouble(properties, "x", transformer.getX());

        } else if (identifiable instanceof ThreeWindingsTransformer transformer) {
            for (ThreeWindingsTransformer.Leg leg : transformer.getLegs()) {
                int side = leg.getSide().getNum();
                putDouble(properties, "r" + side, leg.getR());
                putDouble(properties, "x" + side, leg.getX());
            }
        }

        readConnections(identifiable, properties);
        return properties;
    }

    private void readConnections(Identifiable<?> identifiable, Map<String, Object> properties) {
        if (identifiable instanceof Injection<?> injection) {
            properties.put("connected", injection.getTerminal().isConnected());

        } else if (identifiable instanceof Branch<?> branch) {
            properties.put("connected1", branch.getTerminal1().isConnected());
            properties.put("connected2", branch.getTerminal2().isConnected());

        } else if (identifiable instanceof ThreeWindingsTransformer transformer) {
            for (ThreeWindingsTransformer.Leg leg : transformer.getLegs()) {
                properties.put("connected" + leg.getSide().getNum(), leg.getTerminal().isConnected());
            }
        }
    }

    private static void putDouble(Map<String, Object> properties, String key, double value) {
        if (!Double.isNaN(value)) {
            properties.put(key, value);
        }
    }

    private static <C extends Connectable<C>> ConnectablePosition.Feeder feederOf(Connectable<C> connectable, int side) {
        ConnectablePosition<C> position = connectable.getExtension(ConnectablePosition.class);
        return position == null ? null : feederAt(position, side);
    }

    private static ConnectablePosition.Feeder feederAt(ConnectablePosition<?> position, int side) {
        return switch (side) {
            case 0 -> position.getFeeder();
            case 1 -> position.getFeeder1();
            case 2 -> position.getFeeder2();
            default -> position.getFeeder3();
        };
    }

    @SuppressWarnings("unchecked")
    private static <C extends Connectable<C>> void setFeederPosition(Connectable<C> connectable, int side,int order, ConnectablePosition.Direction direction) {
        ConnectablePosition<C> position = connectable.getExtension(ConnectablePosition.class);
        ConnectablePosition.Feeder feeder = position == null ? null : feederAt(position, side);
        if (feeder != null) {
            feeder.setOrder(order).setDirection(direction);
            return;
        }

        ConnectablePositionAdder<C> adder = connectable.newExtension(ConnectablePositionAdder.class);
        for (int s = 0; s <= 3; s++) {
            ConnectablePosition.Feeder kept = position == null ? null : feederAt(position, s);
            if (s == side) {
                newFeeder(adder, s).withName(connectable.getId()).withOrder(order).withDirection(direction).add();
            } else if (kept != null) {
                ConnectablePositionAdder.FeederAdder<C> copy = newFeeder(adder, s)
                        .withName(kept.getName().orElse(connectable.getId()))
                        .withDirection(kept.getDirection());
                kept.getOrder().ifPresent(copy::withOrder);
                copy.add();
            }
        }
        adder.add();
    }

    private static <C extends Connectable<C>> ConnectablePositionAdder.FeederAdder<C> newFeeder(ConnectablePositionAdder<C> adder, int side) {
        return switch (side) {
            case 0 -> adder.newFeeder();
            case 1 -> adder.newFeeder1();
            case 2 -> adder.newFeeder2();
            default -> adder.newFeeder3();
        };
    }

    private record FeederSlot(Connectable<?> connectable, int side, int section, Integer order,
                              ConnectablePosition.Direction direction) {
    }

    public void ensurePositions(VoltageLevel voltageLevel) {
        if (voltageLevel.getTopologyKind() != TopologyKind.NODE_BREAKER) {
            return;
        }

        List<FeederSlot> feeders = new ArrayList<>();
        for (Connectable<?> connectable : voltageLevel.getConnectables()) {
            if (connectable instanceof BusbarSection) {
                continue;
            }
            for (Terminal terminal : connectable.getTerminals()) {
                if (terminal.getVoltageLevel() != voltageLevel) {
                    continue;
                }
                int side = sideOf(connectable, terminal.getNodeBreakerView().getNode());
                ConnectablePosition.Feeder feeder = feederOf(connectable, side);
                ConnectablePosition.Direction direction = feeder == null
                        || feeder.getDirection() == ConnectablePosition.Direction.UNDEFINED
                        ? ConnectablePosition.Direction.BOTTOM : feeder.getDirection();
                feeders.add(new FeederSlot(connectable, side, sectionOf(voltageLevel, terminal),
                        feeder == null ? null : feeder.getOrder().orElse(null), direction));
            }
        }
        feeders.sort(Comparator.comparingInt(FeederSlot::section)
                .thenComparing(FeederSlot::order, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(feeder -> feeder.connectable().getId()));
        if (isConsistent(feeders)) {
            return;
        }

        int order = 0;
        for (FeederSlot feeder : feeders) {
            order += 10;
            setFeederPosition(feeder.connectable(), feeder.side(), order, feeder.direction());
        }
    }

    /** Sorted by section then order: every order is set, and they strictly grow along the busbars. */
    private static boolean isConsistent(List<FeederSlot> sortedFeeders) {
        int previous = Integer.MIN_VALUE;
        for (FeederSlot feeder : sortedFeeders) {
            if (feeder.order() == null || feeder.order() <= previous) {
                return false;
            }
            previous = feeder.order();
        }
        return true;
    }

    private static int sectionOf(VoltageLevel voltageLevel, Terminal terminal) {
        String bbsId = BusbarSectionFinderTraverser.findBusbarSectionId(terminal);
        BusbarSection bbs = bbsId == null ? null : voltageLevel.getNodeBreakerView().getBusbarSection(bbsId);
        BusbarSectionPosition position = bbs == null ? null : bbs.getExtension(BusbarSectionPosition.class);
        return position == null ? 0 : position.getSectionIndex();
    }

    private static int sideOf( Connectable<?> connectable, int node) {
        if ( connectable instanceof Injection<?>) {
            return 0;
        }

        List<? extends Terminal> terminals = connectable.getTerminals();
        for (int i=0; i< terminals.size(); i++) {
            if (terminals.get(i).getNodeBreakerView().getNode() == node) {
                return i+1;
            }
        }
        throw new PowsyblException("Node " + node + " not found on connectable " + connectable.getId());
    }
}
