package vn.parking.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class AuthLoggingTest {
  @Test
  void loginRequestTextDoesNotIncludeCredentials() {
    var login = new AuthController.Login("fixture-username", "fixture-password");
    assertFalse(login.toString().contains(login.username()));
    assertFalse(login.toString().contains(login.password()));
  }

  @Test
  void csrfRedactionPreservesTheJsonContract() throws Exception {
    var token = new AuthController.CsrfView("fixture-csrf", "X-CSRF-TOKEN");
    assertFalse(token.toString().contains(token.token()));
    var mapper = new ObjectMapper();
    var json = mapper.readTree(mapper.writeValueAsBytes(token));
    assertEquals(2, json.size());
    assertEquals(token.token(), json.get("token").asText());
    assertEquals(token.headerName(), json.get("headerName").asText());
  }
}
