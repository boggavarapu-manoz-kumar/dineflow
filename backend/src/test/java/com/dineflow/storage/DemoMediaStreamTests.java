package com.dineflow.storage;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DemoMediaStreamTests {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void demoVideoStream_enforcesSignedToken_blocksDirectTabDownload_andStreamsPartialRanges() throws Exception {
        // 1. Missing or tampered token is rejected
        mockMvc.perform(get("/api/v1/public/media/demo-stream"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/public/media/demo-stream").param("token", "tampered-token"))
                .andExpect(status().isForbidden());

        // 2. Request a valid short-lived signed stream token
        MvcResult tokenResult = mockMvc.perform(post("/api/v1/public/media/demo-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.streamUrl").value(startsWith("/api/v1/public/media/demo-stream?token=")))
                .andReturn();

        JsonNode root = objectMapper.readTree(tokenResult.getResponse().getContentAsString());
        String token = root.path("data").path("token").asText();

        // 3. Direct browser tab navigation (Sec-Fetch-Dest: document) is blocked
        mockMvc.perform(get("/api/v1/public/media/demo-stream")
                        .param("token", token)
                        .header("Sec-Fetch-Dest", "document"))
                .andExpect(status().isForbidden());

        // 4. Valid video element Range request streams 206 Partial Content with no-store & inline headers
        mockMvc.perform(get("/api/v1/public/media/demo-stream")
                        .param("token", token)
                        .header("Sec-Fetch-Dest", "video")
                        .header("Range", "bytes=0-1023"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Type", "video/mp4"))
                .andExpect(header().string("Content-Disposition", "inline"))
                .andExpect(header().string("Cache-Control", containsString("no-store")))
                .andExpect(header().string("Accept-Ranges", "bytes"))
                .andExpect(header().string("Content-Range", startsWith("bytes 0-1023/")));
    }
}
