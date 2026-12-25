import 'dart:convert';

import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// Waits for [request]; whatever it throws becomes an [AppError].
Future<T> answerOf<T>(Future<T> request) async {
  try {
    return await request;
  } on Object catch (error) {
    throw AppError.from(error);
  }
}

/// A generated model as plain JSON, as the server sent it: what the store
/// keeps.
Json plainJson(Object model) => jsonDecode(jsonEncode(model)) as Json;
