// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'starter_set.dart';

part 'starter_set_request.g.dart';

@JsonSerializable()
class StarterSetRequest {
  const StarterSetRequest({required this.setValue});

  factory StarterSetRequest.fromJson(Map<String, Object?> json) =>
      _$StarterSetRequestFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `set`.
  @JsonKey(name: 'set')
  final StarterSet setValue;

  Map<String, Object?> toJson() => _$StarterSetRequestToJson(this);
}
