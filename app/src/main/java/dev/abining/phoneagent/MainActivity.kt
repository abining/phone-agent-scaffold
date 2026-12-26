package dev.abining.phoneagent

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text

// M0 placeholder. Screens land in order: Providers -> MCP servers -> Chat/Agent -> Logs.
// Core policy logic (tool grouping, approval gate, provider switching, compaction)
// is prototyped and tested in /core and ports here as pure Kotlin.
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface { Text("Phone Agent Scaffold") }
            }
        }
    }
}
