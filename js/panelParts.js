// What each part of the 3D control panel does. Plain language first, one sourced fact each.
export const PANEL_PARTS = [
  {
    id: "cpu", name: "PLC CPU", group: "Controller",
    what: "The brain. A rugged industrial computer that reads every input, runs your program, writes every output, then does it again, thousands of times a minute.",
    why: "Before PLCs, logic was built from hardwired relays. Changing how a machine behaved meant rewiring. With a PLC you change the program instead.",
    bas: "In building automation, a DDC controller or a PLC speaking BACnet plays this role for air handlers, chillers and pumps.",
    fact: "NIST: a solid state control system with user programmable memory for I/O control, logic, timing, counting, PID control, communication, arithmetic and data processing.", src: "nist_plc"
  },
  {
    id: "psu", name: "24 VDC Power Supply", group: "Controller",
    what: "Turns the building's 120/240 VAC into clean 24 VDC for the PLC, the I/O cards and the sensors.",
    why: "24 VDC is the standard control voltage in most panels: safer to work around than line voltage and what most sensors expect.",
    bas: "Building controllers often run on 24 VAC from a transformer instead. Always check the nameplate before you land wires.",
    fact: "On an AutomationDirect CLICK PLC, 24 VDC from the supply output is wired to the CPU's power connector.", src: "ad_click"
  },
  {
    id: "di", name: "Discrete Input Card", group: "I/O",
    what: "Reads on/off signals: pushbuttons, limit switches, proximity sensors. Each channel becomes a single bit (1 or 0) in PLC memory.",
    why: "It isolates the field wiring from the CPU, so a voltage spike on a sensor wire doesn't reach the brain.",
    bas: "Think of a filter status switch, a fan proof of flow switch, or a door contact.",
    fact: "Each channel has its own optocoupler writing to its own memory bit; cards typically have 4, 8, 16 or 32 channels.", src: "controlcom_io"
  },
  {
    id: "do", name: "Discrete Output Card", group: "I/O",
    what: "Switches loads on and off: lamps, solenoid valves, relays and motor starters.",
    why: "The CPU can't drive a motor directly. The output card switches a small current that pulls in a contactor, which switches the big current.",
    bas: "Start/stop commands to fans and pumps, or opening a two position damper.",
    fact: "Outputs use opto-isolated transistors for DC, TRIACs for AC, or small relays; cards typically have 4 to 32 channels.", src: "controlcom_io"
  },
  {
    id: "ai", name: "Analog Input Card", group: "I/O",
    what: "Reads continuous values like temperature, pressure or level, usually as a 4-20 mA current, and converts them to a number with an analog to digital converter.",
    why: "Many signals aren't just on or off. The PLC needs to know how hot, how full, how fast.",
    bas: "Supply air temperature, duct static pressure and chilled water flow all come in through analog inputs.",
    fact: "4 mA is a 'live zero': a broken wire reads 0 mA, so the PLC can tell a fault from a real zero reading.", src: "fluke_420"
  },
  {
    id: "switch", name: "Managed Ethernet Switch", group: "Network",
    what: "Connects the PLC, the HMI and the plant network so they can exchange data over Ethernet.",
    why: "A managed switch can split traffic into VLANs, filter multicast and mirror ports for troubleshooting. An unmanaged switch just forwards everything.",
    bas: "BACnet/IP controllers, the building's front end server and IT uplinks often meet at a switch like this.",
    fact: "Managed switches add VLANs, IGMP snooping, port mirroring and diagnostic relays on top of basic switching.", src: "balluff_switch"
  },
  {
    id: "hmi", name: "HMI Touchscreen", group: "Network",
    what: "The screen operators use to see what the machine is doing and to change setpoints or start and stop equipment.",
    why: "It talks to the PLC over the network. The PLC still does the controlling; the HMI is the window and the buttons.",
    bas: "In buildings this is often a graphics workstation or web page in the building automation front end.",
    fact: "NIST: the hardware or software through which an operator interacts with a controller, from buttons and lights to an industrial PC with graphics.", src: "nist_hmi"
  },
  {
    id: "breakers", name: "Disconnect & Circuit Breakers", group: "Power",
    what: "The main disconnect kills power to the panel; the breakers protect each circuit from overloads and short circuits.",
    why: "If something shorts, the breaker trips before wires overheat or the panel catches fire.",
    bas: "Same idea in any mechanical control panel or VFD enclosure you'll work on.",
    fact: "UL 508A covers industrial control panels up to 1000 V, and NEC Article 409 requires a short circuit current rating on the nameplate.", src: "siemens_ul508a"
  },
  {
    id: "contactor", name: "Motor Contactor & Overload", group: "Power",
    what: "A heavy duty relay. A 24 V coil, energized by a PLC output, closes big contacts that send line power to the motor. The overload trips if the motor draws too much current for too long.",
    why: "It lets a tiny PLC output safely control a large motor.",
    bas: "Fans and pumps use these, or a VFD (variable frequency drive) when speed control is needed.",
    fact: "Discrete outputs drive loads such as lamps, solenoid valves and motor starters.", src: "controlcom_io"
  },
  {
    id: "terminals", name: "Terminal Blocks & Wire Duct", group: "Power",
    what: "Where field wires land before going to the I/O cards. The gray slotted ducts keep the wiring organized.",
    why: "You can swap a sensor or a card without rewiring everything, and you can test signals at the terminals.",
    bas: "Most of your troubleshooting time is spent with a meter on terminals like these.",
    fact: "For DC I/O: sinking provides a path to the supply common (-); sourcing provides a path to the supply (+). Match your sensor type to your card.", src: "ad_sinksource"
  },
  {
    id: "pushbuttons", name: "Start / Stop Pushbuttons", group: "Field devices",
    what: "Operator buttons wired to discrete inputs. Start is normally open. Stop is normally closed, so its input is ON when nobody is pressing it.",
    why: "If a stop wire breaks, the input drops OFF exactly like a press, and the machine stops. A broken start wire just means it won't start: the safe way to fail.",
    bas: "Hand/Off/Auto switches on motor starters work on the same principle.",
    fact: "With a normally open stop there is no way to tell an open switch from a broken wire; normally closed contacts let a break be detected.", src: "digikey_estop"
  },
  {
    id: "prox", name: "Proximity Sensor", group: "Field devices",
    what: "Detects a metal part without touching it and switches a discrete input on.",
    why: "No moving contacts to wear out, so it lasts millions of cycles.",
    bas: "Similar three wire sensors show up as occupancy sensors or damper end switches.",
    fact: "Three wire DC sensors come as NPN (sinking) or PNP (sourcing); the input card has to match.", src: "ad_sinksource"
  },
  {
    id: "temp", name: "Temperature Transmitter", group: "Field devices",
    what: "Measures temperature with an RTD or thermocouple and sends it to the analog card as a 4-20 mA signal.",
    why: "Current doesn't drop over long wire runs the way voltage does, so the reading stays accurate.",
    bas: "Duct and pipe temperature sensors on every air handler and chiller plant.",
    fact: "The current signal isn't affected by voltage drop in the wiring, which is why 4-20 mA works over long distances.", src: "fluke_420"
  },
  {
    id: "motor", name: "Motor", group: "Field devices",
    what: "The load being controlled: a conveyor, pump or fan motor.",
    why: "Everything in the panel exists to run equipment like this safely and on command.",
    bas: "Supply fans, return fans, chilled and hot water pumps.",
    fact: "PLC outputs drive motor starters rather than the motor directly.", src: "controlcom_io"
  },
  {
    id: "stack", name: "Stack Light", group: "Field devices",
    what: "Green, amber and red lamps on top of the panel that show machine status at a glance.",
    why: "Operators across the room can see if the line is running or faulted without walking to the HMI.",
    bas: "Alarm beacons and status lights on mechanical equipment.",
    fact: "NIST counts even a panel of buttons and indicator lights as a form of HMI.", src: "nist_hmi"
  }
];
