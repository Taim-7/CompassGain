using System;
namespace CompassGain { internal static class EngineRunner {static int Main(){string q=Checks.Run();Console.WriteLine(q);return q.StartsWith("PASS",StringComparison.Ordinal)?0:1;}}}
