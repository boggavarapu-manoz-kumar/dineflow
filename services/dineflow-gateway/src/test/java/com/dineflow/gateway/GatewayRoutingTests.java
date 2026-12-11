package com.dineflow.gateway;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class GatewayRoutingTests {

    private static HttpServer monolithServer;
    private static HttpServer mediaServer;

    @Autowired
    private WebApplicationContext context;

    @BeforeAll
    static void startMockUpstreams() throws Exception {
        monolithServer = HttpServer.create(new InetSocketAddress(0), 0);
        monolithServer.createContext("/api/v1/health", ex -> {
            byte[] resp = "{\"success\":true,\"upstream\":\"monolith\"}".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, resp.length);
            ex.getResponseBody().write(resp);
            ex.close();
        });
        monolithServer.start();

        mediaServer = HttpServer.create(new InetSocketAddress(0), 0);
        mediaServer.createContext("/api/v1/public/images/demo.png", ex -> {
            byte[] resp = "MEDIA_BYTES".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "image/png");
            ex.sendResponseHeaders(200, resp.length);
            ex.getResponseBody().write(resp);
            ex.close();
        });
        mediaServer.start();
    }

    @AfterAll
    static void stopMockUpstreams() {
        if (monolithServer != null) monolithServer.stop(0);
        if (mediaServer != null) mediaServer.stop(0);
    }

    @DynamicPropertySource
    static void configureUpstreamUrls(DynamicPropertyRegistry registry) {
        registry.add("MONOLITH_URL", () -> "http://127.0.0.1:" + monolithServer.getAddress().getPort());
        registry.add("MEDIA_SERVICE_URL", () -> "http://127.0.0.1:" + mediaServer.getAddress().getPort());
    }

    @Test
    void routesDefaultApiTrafficToMonolithAndMediaTrafficToMediaService() throws Exception {
        MockMvc mockMvc = MockMvcBuilders.webAppContextSetup(context).build();

        // Default traffic goes to monolith with sanitized X-Correlation-ID & Strangler headers
        mockMvc.perform(get("/api/v1/health").header("X-Correlation-ID", "corr-gw-test-01"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-ID", "corr-gw-test-01"))
                .andExpect(header().string("X-DineFlow-Routed-By", "dineflow-gateway"))
                .andExpect(header().string("X-DineFlow-Route-Id", "monolith-default"))
                .andExpect(content().string("{\"success\":true,\"upstream\":\"monolith\"}"));

        // Wave 1 Strangler Fig route shifts /api/v1/public/images/** cleanly to media-service
        mockMvc.perform(get("/api/v1/public/images/demo.png"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-DineFlow-Route-Id", "media-public-images"))
                .andExpect(content().string("MEDIA_BYTES"));
    }
}
